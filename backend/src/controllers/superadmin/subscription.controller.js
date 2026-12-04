
import prisma from "../../models/prisma.js";

const sendError = (res, error, message = "Something went wrong") => {
    console.error("Subscription Error:", error);

    if (error.code === "P2002") {
        return res.status(409).json({
            success: false,
            message: "Duplicate subscription data",
        });
    }

    if (error.code === "P2025") {
        return res.status(404).json({
            success: false,
            message: "Subscription not found",
        });
    }

    return res.status(500).json({
        success: false,
        message,
    });
};

const addBillingPeriod = (date, billingCycle) => {
    const result = new Date(date);

    if (billingCycle === "MONTHLY") {
        result.setMonth(result.getMonth() + 1);
    } else {
        result.setFullYear(result.getFullYear() + 1);
    }

    return result;
};

const getPlanPrice = (plan, billingCycle) => {
    return billingCycle === "MONTHLY"
        ? plan.monthlyPrice
        : plan.yearlyPrice;
};

const subscriptionInclude = {
    restaurant: {
        select: {
            id: true,
            name: true,
            code: true,
            email: true,
            phone: true,
            active: true,
        },
    },
    plan: true,
    _count: {
        select: {
            payments: true,
            addons: true,
        },
    },
};

// CREATE SUBSCRIPTION
export const createSubscription = async (req, res) => {
    try {
        const {
            restaurantId,
            planId,
            billingCycle,
            notes,
        } = req.body;

        if (!restaurantId || !planId) {
            return res.status(400).json({
                success: false,
                message: "Restaurant and plan are required",
            });
        }

        if (!["MONTHLY", "YEARLY"].includes(billingCycle)) {
            return res.status(400).json({
                success: false,
                message: "Billing cycle must be MONTHLY or YEARLY",
            });
        }

        const restaurant = await prisma.restaurant.findUnique({
            where: { id: restaurantId },
        });

        if (!restaurant || !restaurant.active) {
            return res.status(404).json({
                success: false,
                message: "Active restaurant not found",
            });
        }

        const plan = await prisma.saasPlan.findUnique({
            where: { id: planId },
        });

        if (!plan || !plan.active) {
            return res.status(404).json({
                success: false,
                message: "Active subscription plan not found",
            });
        }

        const existingSubscription =
            await prisma.restaurantSubscription.findFirst({
                where: {
                    restaurantId,
                    status: {
                        in: [
                            "PENDING",
                            "TRIAL",
                            "ACTIVE",
                            "GRACE",
                            "READ_ONLY",
                        ],
                    },
                },
            });

        if (existingSubscription) {
            return res.status(409).json({
                success: false,
                message: "Restaurant already has an ongoing subscription",
                subscriptionId: existingSubscription.id,
            });
        }

        const now = new Date();
        const trialDays = plan.trialDays || 0;
        const isTrial = trialDays > 0;

        const startDate = isTrial ? now : null;

        const endDate = isTrial
            ? new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000)
            : null;

        const subscription = await prisma.restaurantSubscription.create({
            data: {
                restaurantId,
                planId,
                billingCycle,
                status: isTrial ? "TRIAL" : "PENDING",
                startDate,
                endDate,
                amount: getPlanPrice(plan, billingCycle),
                currency: plan.currency,
                notes: notes?.trim() || null,
            },
            include: subscriptionInclude,
        });

        return res.status(201).json({
            success: true,
            message: isTrial
                ? "Trial subscription created successfully"
                : "Pending subscription created successfully",
            data: subscription,
        });
    } catch (error) {
        return sendError(res, error, "Unable to create subscription");
    }
};

// GET ALL SUBSCRIPTIONS
export const getSubscriptions = async (req, res) => {
    try {
        const {
            status,
            restaurantId,
            planId,
            search,
        } = req.query;

        const where = {};

        const allowedStatuses = [
            "PENDING",
            "TRIAL",
            "ACTIVE",
            "GRACE",
            "READ_ONLY",
            "CANCELLED",
            "EXPIRED",
        ];

        if (status) {
            if (!allowedStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid subscription status",
                });
            }

            where.status = status;
        }

        if (restaurantId) {
            where.restaurantId = String(restaurantId);
        }

        if (planId) {
            where.planId = String(planId);
        }

        if (search && String(search).trim()) {
            where.restaurant = {
                name: {
                    contains: String(search).trim(),
                },
            };
        }

        const subscriptions =
            await prisma.restaurantSubscription.findMany({
                where,
                include: subscriptionInclude,
                orderBy: {
                    createdAt: "desc",
                },
            });

        return res.json({
            success: true,
            count: subscriptions.length,
            data: subscriptions,
        });
    } catch (error) {
        return sendError(res, error, "Unable to fetch subscriptions");
    }
};

// GET SUBSCRIPTION BY ID
export const getSubscriptionById = async (req, res) => {
    try {
        const subscription =
            await prisma.restaurantSubscription.findUnique({
                where: {
                    id: req.params.id,
                },
                include: {
                    ...subscriptionInclude,
                    payments: {
                        orderBy: {
                            createdAt: "desc",
                        },
                    },
                    addons: {
                        include: {
                            module: true,
                        },
                    },
                },
            });

        if (!subscription) {
            return res.status(404).json({
                success: false,
                message: "Subscription not found",
            });
        }

        return res.json({
            success: true,
            data: subscription,
        });
    } catch (error) {
        return sendError(res, error, "Unable to fetch subscription");
    }
};

// UPDATE SUBSCRIPTION STATUS
export const updateSubscriptionStatus = async (req, res) => {
    try {
        const { status, notes } = req.body;

        const allowedStatuses = [
            "PENDING",
            "TRIAL",
            "GRACE",
            "READ_ONLY",
            "CANCELLED",
            "EXPIRED",
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: status === "ACTIVE"
                    ? "Subscription can only be activated after payment verification"
                    : "Invalid subscription status",
            });
        }

        const existing =
            await prisma.restaurantSubscription.findUnique({
                where: {
                    id: req.params.id,
                },
            });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Subscription not found",
            });
        }

        const now = new Date();

        const data = {
            status,
        };

        if (status === "TRIAL") {
            if (!existing.startDate || !existing.endDate) {
                return res.status(400).json({
                    success: false,
                    message: "Trial start date and end date are required",
                });
            }

            if (existing.endDate <= now) {
                return res.status(400).json({
                    success: false,
                    message: "Trial period has already expired",
                });
            }

            data.graceEndsAt = null;
        }

        if (status === "GRACE") {
            if (!existing.endDate) {
                return res.status(400).json({
                    success: false,
                    message: "Subscription end date is required for grace period",
                });
            }

            data.graceEndsAt = new Date(
                existing.endDate.getTime() + 7 * 24 * 60 * 60 * 1000
            );
        }

        if (
            status === "READ_ONLY" ||
            status === "EXPIRED" ||
            status === "CANCELLED"
        ) {
            data.graceEndsAt = null;
        }

        if (notes !== undefined) {
            data.notes = notes?.trim() || null;
        }

        const subscription =
            await prisma.restaurantSubscription.update({
                where: {
                    id: req.params.id,
                },
                data,
                include: subscriptionInclude,
            });

        return res.json({
            success: true,
            message: "Subscription status updated successfully",
            data: subscription,
        });
    } catch (error) {
        return sendError(
            res,
            error,
            "Unable to update subscription status"
        );
    }
};

// RENEW SUBSCRIPTION
// Renewal must happen through verified payment.
export const renewSubscription = async (req, res) => {
    try {
        const existing =
            await prisma.restaurantSubscription.findUnique({
                where: {
                    id: req.params.id,
                },
            });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Subscription not found",
            });
        }

        if (existing.status === "CANCELLED") {
            return res.status(400).json({
                success: false,
                message: "Cancelled subscription cannot be renewed",
            });
        }

        return res.status(409).json({
            success: false,
            message:
                "Direct renewal is disabled. Create a payment and verify it to renew this subscription.",
            subscriptionId: existing.id,
            paymentEndpoint: "/api/superadmin/payments",
        });
    } catch (error) {
        return sendError(
            res,
            error,
            "Unable to process subscription renewal"
        );
    }
};
