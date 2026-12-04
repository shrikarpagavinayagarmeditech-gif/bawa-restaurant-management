
import prisma from "../../models/prisma.js";

/*
|--------------------------------------------------------------------------
| Common Helpers
|--------------------------------------------------------------------------
*/

const sendError = (res, error, message = "Something went wrong") => {
    console.error("Payment Error:", error);

    if (error.code === "P2002") {
        return res.status(409).json({
            success: false,
            message: "Payment reference already exists",
        });
    }

    if (error.code === "P2025") {
        return res.status(404).json({
            success: false,
            message: "Payment not found",
        });
    }

    return res.status(500).json({
        success: false,
        message,
    });
};

const validMethods = [
    "CASH",
    "MANUAL_UPI",
    "BANK_TRANSFER",
    "ONLINE_GATEWAY",
];

const validStatuses = [
    "PENDING",
    "SUBMITTED",
    "VERIFIED",
    "REJECTED",
    "FAILED",
    "REFUNDED",
];

const addBillingPeriod = (date, cycle) => {
    const result = new Date(date);

    if (cycle === "MONTHLY") {
        result.setMonth(result.getMonth() + 1);
    } else if (cycle === "YEARLY") {
        result.setFullYear(result.getFullYear() + 1);
    } else {
        throw new Error("INVALID_BILLING_CYCLE");
    }

    return result;
};

const toAmountInPaise = (value) => {
    const number = Number(value);

    if (!Number.isFinite(number) || number <= 0) {
        return null;
    }

    return Math.round(number * 100);
};

const paymentInclude = {
    subscription: {
        include: {
            restaurant: {
                select: {
                    id: true,
                    name: true,
                    code: true,
                    email: true,
                    phone: true,
                },
            },
            plan: true,
        },
    },
};

/*
|--------------------------------------------------------------------------
| Audit Log Helper
|--------------------------------------------------------------------------
*/

const createPaymentAudit = async (
    tx,
    req,
    {
        restaurantId,
        actorUserId,
        action,
        entityId,
        description,
        metadata = {},
    }
) => {
    return tx.auditLog.create({
        data: {
            restaurantId,
            actorUserId,
            action,
            entity: "PAYMENT",
            entityId,
            description,
            metadata,
            ipAddress: req.ip || null,
            userAgent: req.get("user-agent") || null,
        },
    });
};

/*
|--------------------------------------------------------------------------
| CREATE PAYMENT
|--------------------------------------------------------------------------
*/

export const createPayment = async (req, res) => {
    try {
        const {
            subscriptionId,
            amount,
            method,
            transactionRef,
            proofUrl,
            notes,
            gatewayOrderId,
            receivedBy,
        } = req.body;

        const actorUserId = req.user?.id;

        if (!actorUserId) {
            return res.status(401).json({
                success: false,
                message: "Authenticated Super Admin is required",
            });
        }

        if (!subscriptionId || amount === undefined || !method) {
            return res.status(400).json({
                success: false,
                message: "Subscription, amount and payment method are required",
            });
        }

        if (!validMethods.includes(method)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method",
            });
        }

        const paymentAmount = toAmountInPaise(amount);

        if (paymentAmount === null) {
            return res.status(400).json({
                success: false,
                message: "Payment amount must be greater than zero",
            });
        }

        const subscription =
            await prisma.restaurantSubscription.findUnique({
                where: { id: subscriptionId },
                include: { plan: true },
            });

        if (!subscription) {
            return res.status(404).json({
                success: false,
                message: "Subscription not found",
            });
        }

        if (["CANCELLED", "EXPIRED"].includes(subscription.status)) {
            return res.status(400).json({
                success: false,
                message: "Cannot pay for a cancelled or expired subscription",
            });
        }

        const subscriptionAmount = toAmountInPaise(subscription.amount);

        if (
            subscriptionAmount === null ||
            paymentAmount !== subscriptionAmount
        ) {
            return res.status(400).json({
                success: false,
                message: "Payment amount must match the subscription amount",
                expectedAmount: Number(subscription.amount),
            });
        }

        if (method === "CASH") {
            if (!transactionRef?.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Cash receipt number is required",
                });
            }

            if (!receivedBy?.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Received by name is required for cash payments",
                });
            }
        }

        if (method === "MANUAL_UPI" || method === "BANK_TRANSFER") {
            if (!transactionRef?.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Transaction reference is required",
                });
            }
        }

        if (method === "ONLINE_GATEWAY" && !gatewayOrderId?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Gateway order ID is required",
            });
        }

        const payment = await prisma.$transaction(async (tx) => {
            const createdPayment = await tx.payment.create({
                data: {
                    subscriptionId,
                    amount: String(Number(amount).toFixed(2)),
                    currency: subscription.currency,
                    method,
                    status: "SUBMITTED",
                    transactionRef: transactionRef?.trim() || null,
                    proofUrl: proofUrl || null,
                    gatewayOrderId: gatewayOrderId?.trim() || null,
                    receivedBy:
                        method === "CASH"
                            ? receivedBy.trim()
                            : null,
                    notes: notes?.trim() || null,
                },
            });

            await createPaymentAudit(tx, req, {
                restaurantId: subscription.restaurantId,
                actorUserId,
                action: "PAYMENT_CREATED",
                entityId: createdPayment.id,
                description: `${method} payment submitted for ${subscription.restaurantId}`,
                metadata: {
                    amount: Number(amount),
                    currency: subscription.currency,
                    method,
                    transactionRef: transactionRef?.trim() || null,
                    receivedBy:
                        method === "CASH"
                            ? receivedBy.trim()
                            : null,
                    subscriptionId,
                },
            });

            return tx.payment.findUnique({
                where: { id: createdPayment.id },
                include: paymentInclude,
            });
        });

        return res.status(201).json({
            success: true,
            message:
                method === "CASH"
                    ? "Cash payment recorded. Verification required."
                    : "Payment submitted successfully. Verification required.",
            data: payment,
        });
    } catch (error) {
        return sendError(res, error, "Unable to create payment");
    }
};

/*
|--------------------------------------------------------------------------
| GET ALL PAYMENTS
|--------------------------------------------------------------------------
*/

export const getPayments = async (req, res) => {
    try {
        const {
            status,
            method,
            subscriptionId,
            restaurantId,
        } = req.query;

        const where = {};

        if (status) {
            if (!validStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid payment status",
                });
            }

            where.status = status;
        }

        if (method) {
            if (!validMethods.includes(method)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid payment method",
                });
            }

            where.method = method;
        }

        if (subscriptionId) {
            where.subscriptionId = String(subscriptionId);
        }

        if (restaurantId) {
            where.subscription = {
                restaurantId: String(restaurantId),
            };
        }

        const payments = await prisma.payment.findMany({
            where,
            include: paymentInclude,
            orderBy: {
                createdAt: "desc",
            },
        });

        return res.json({
            success: true,
            count: payments.length,
            data: payments,
        });
    } catch (error) {
        return sendError(res, error, "Unable to fetch payments");
    }
};

/*
|--------------------------------------------------------------------------
| GET PAYMENT BY ID
|--------------------------------------------------------------------------
*/

export const getPaymentById = async (req, res) => {
    try {
        const payment = await prisma.payment.findUnique({
            where: {
                id: req.params.id,
            },
            include: paymentInclude,
        });

        if (!payment) {
            return res.status(404).json({
                success: false,
                message: "Payment not found",
            });
        }

        return res.json({
            success: true,
            data: payment,
        });
    } catch (error) {
        return sendError(res, error, "Unable to fetch payment");
    }
};

/*
|--------------------------------------------------------------------------
| VERIFY PAYMENT
|--------------------------------------------------------------------------
*/

export const verifyPayment = async (req, res) => {
    try {
        const { notes } = req.body;

        const paymentId = req.params.id;
        const actorUserId = req.user?.id;

        if (!actorUserId) {
            return res.status(401).json({
                success: false,
                message: "Authenticated Super Admin is required",
            });
        }

        const result = await prisma.$transaction(async (tx) => {
            const payment = await tx.payment.findUnique({
                where: { id: paymentId },
                include: {
                    subscription: {
                        include: { plan: true },
                    },
                },
            });

            if (!payment) {
                throw new Error("PAYMENT_NOT_FOUND");
            }

            if (payment.status === "VERIFIED") {
                throw new Error("PAYMENT_ALREADY_VERIFIED");
            }

            if (!["PENDING", "SUBMITTED"].includes(payment.status)) {
                throw new Error("PAYMENT_NOT_VERIFIABLE");
            }

            const subscription = payment.subscription;

            if (
                ["CANCELLED", "EXPIRED"].includes(subscription.status)
            ) {
                throw new Error("SUBSCRIPTION_NOT_PAYABLE");
            }

            const paymentAmount = toAmountInPaise(payment.amount);
            const subscriptionAmount = toAmountInPaise(subscription.amount);

            if (
                paymentAmount === null ||
                subscriptionAmount === null ||
                paymentAmount !== subscriptionAmount
            ) {
                throw new Error("PAYMENT_AMOUNT_MISMATCH");
            }

            const now = new Date();

            const baseDate =
                subscription.endDate && subscription.endDate > now
                    ? subscription.endDate
                    : now;

            const endDate = addBillingPeriod(
                baseDate,
                subscription.billingCycle
            );

            // Conditional update prevents two admins verifying the same payment.
            const claimPayment = await tx.payment.updateMany({
                where: {
                    id: paymentId,
                    status: {
                        in: ["PENDING", "SUBMITTED"],
                    },
                },
                data: {
                    status: "VERIFIED",
                    verifiedBy: actorUserId,
                    verifiedAt: now,
                    paidAt: now,
                    notes: notes?.trim() || payment.notes,
                },
            });

            if (claimPayment.count !== 1) {
                throw new Error("PAYMENT_ALREADY_PROCESSED");
            }

            const updatedSubscription =
                await tx.restaurantSubscription.update({
                    where: { id: subscription.id },
                    data: {
                        status: "ACTIVE",
                        startDate: subscription.startDate || now,
                        endDate,
                        graceEndsAt: null,
                    },
                });

            await createPaymentAudit(tx, req, {
                restaurantId: subscription.restaurantId,
                actorUserId,
                action: "PAYMENT_VERIFIED",
                entityId: paymentId,
                description: `Payment verified for ${subscription.restaurantId}`,
                metadata: {
                    amount: Number(payment.amount),
                    currency: payment.currency,
                    method: payment.method,
                    transactionRef: payment.transactionRef || null,
                    previousSubscriptionStatus: subscription.status,
                    newSubscriptionStatus: "ACTIVE",
                    previousEndDate: subscription.endDate
                        ? subscription.endDate.toISOString()
                        : null,
                    newEndDate: endDate.toISOString(),
                },
            });

            const updatedPayment = await tx.payment.findUnique({
                where: { id: paymentId },
                include: paymentInclude,
            });

            return {
                payment: updatedPayment,
                subscription: updatedSubscription,
            };
        });

        return res.json({
            success: true,
            message: "Payment verified and subscription activated successfully",
            data: result,
        });
    } catch (error) {
        if (error.message === "PAYMENT_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Payment not found",
            });
        }

        if (error.message === "PAYMENT_ALREADY_VERIFIED") {
            return res.status(409).json({
                success: false,
                message: "Payment already verified",
            });
        }

        if (error.message === "PAYMENT_ALREADY_PROCESSED") {
            return res.status(409).json({
                success: false,
                message: "Payment has already been processed",
            });
        }

        if (error.message === "PAYMENT_NOT_VERIFIABLE") {
            return res.status(400).json({
                success: false,
                message: "Payment cannot be verified in its current status",
            });
        }

        if (error.message === "PAYMENT_AMOUNT_MISMATCH") {
            return res.status(400).json({
                success: false,
                message: "Payment amount does not match subscription amount",
            });
        }

        if (error.message === "SUBSCRIPTION_NOT_PAYABLE") {
            return res.status(400).json({
                success: false,
                message: "Cancelled or expired subscription cannot be activated by payment",
            });
        }

        if (error.message === "INVALID_BILLING_CYCLE") {
            return res.status(400).json({
                success: false,
                message: "Invalid subscription billing cycle",
            });
        }

        return sendError(res, error, "Unable to verify payment");
    }
};

/*
|--------------------------------------------------------------------------
| REJECT PAYMENT
|--------------------------------------------------------------------------
*/

export const rejectPayment = async (req, res) => {
    try {
        const { notes } = req.body;
        const actorUserId = req.user?.id;

        if (!actorUserId) {
            return res.status(401).json({
                success: false,
                message: "Authenticated Super Admin is required",
            });
        }

        if (!notes || !notes.trim()) {
            return res.status(400).json({
                success: false,
                message: "Rejection reason is required",
            });
        }

        const payment = await prisma.$transaction(async (tx) => {
            const existing = await tx.payment.findUnique({
                where: { id: req.params.id },
                include: {
                    subscription: true,
                },
            });

            if (!existing) {
                throw new Error("PAYMENT_NOT_FOUND");
            }

            if (existing.status === "VERIFIED") {
                throw new Error("PAYMENT_ALREADY_VERIFIED");
            }

            if (!["PENDING", "SUBMITTED"].includes(existing.status)) {
                throw new Error("PAYMENT_NOT_REJECTABLE");
            }

            const now = new Date();

            const rejectResult = await tx.payment.updateMany({
                where: {
                    id: req.params.id,
                    status: {
                        in: ["PENDING", "SUBMITTED"],
                    },
                },
                data: {
                    status: "REJECTED",
                    verifiedBy: actorUserId,
                    verifiedAt: now,
                    notes: notes.trim(),
                },
            });

            if (rejectResult.count !== 1) {
                throw new Error("PAYMENT_ALREADY_PROCESSED");
            }

            await createPaymentAudit(tx, req, {
                restaurantId: existing.subscription.restaurantId,
                actorUserId,
                action: "PAYMENT_REJECTED",
                entityId: existing.id,
                description: `Payment rejected for ${existing.subscription.restaurantId}`,
                metadata: {
                    amount: Number(existing.amount),
                    currency: existing.currency,
                    method: existing.method,
                    transactionRef: existing.transactionRef || null,
                    rejectionReason: notes.trim(),
                    previousStatus: existing.status,
                    newStatus: "REJECTED",
                },
            });

            return tx.payment.findUnique({
                where: { id: existing.id },
                include: paymentInclude,
            });
        });

        return res.json({
            success: true,
            message: "Payment rejected successfully",
            data: payment,
        });
    } catch (error) {
        if (error.message === "PAYMENT_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Payment not found",
            });
        }

        if (error.message === "PAYMENT_ALREADY_VERIFIED") {
            return res.status(400).json({
                success: false,
                message: "Verified payment cannot be rejected",
            });
        }

        if (error.message === "PAYMENT_NOT_REJECTABLE") {
            return res.status(400).json({
                success: false,
                message: "Payment cannot be rejected in its current status",
            });
        }

        if (error.message === "PAYMENT_ALREADY_PROCESSED") {
            return res.status(409).json({
                success: false,
                message: "Payment has already been processed",
            });
        }

        return sendError(res, error, "Unable to reject payment");
    }
};
