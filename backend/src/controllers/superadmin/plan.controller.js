
import prisma from "../../models/prisma.js";

const sendError = (res, error, message = "Something went wrong") => {
    console.error("SaaS Plan Error:", error);

    if (error.code === "P2002") {
        return res.status(409).json({
            success: false,
            message: "Plan code already exists",
        });
    }

    if (error.code === "P2025") {
        return res.status(404).json({
            success: false,
            message: "Plan not found",
        });
    }

    return res.status(500).json({
        success: false,
        message,
    });
};

const validatePlan = (body, isUpdate = false) => {
    const errors = [];

    if (!isUpdate || body.name !== undefined) {
        if (typeof body.name !== "string" || !body.name.trim()) {
            errors.push("Plan name is required");
        }
    }

    if (!isUpdate || body.code !== undefined) {
        if (
            typeof body.code !== "string" ||
            !/^[A-Za-z0-9_-]+$/.test(body.code.trim())
        ) {
            errors.push("Valid plan code is required");
        }
    }

    for (const field of ["monthlyPrice", "yearlyPrice"]) {
        if (body[field] !== undefined) {
            const value = Number(body[field]);

            if (!Number.isFinite(value) || value < 0) {
                errors.push(`${field} must be a valid non-negative amount`);
            }
        }
    }

    for (const field of ["maxBranches", "maxUsers", "trialDays", "displayOrder"]) {
        if (body[field] !== undefined && body[field] !== null) {
            if (
                !Number.isInteger(Number(body[field])) ||
                Number(body[field]) < 0
            ) {
                errors.push(`${field} must be a non-negative integer`);
            }
        }
    }

    if (body.active !== undefined && typeof body.active !== "boolean") {
        errors.push("active must be true or false");
    }

    if (
        body.currency !== undefined &&
        (typeof body.currency !== "string" ||
            !/^[A-Za-z]{3}$/.test(body.currency.trim()))
    ) {
        errors.push("Currency must be a 3-letter currency code");
    }

    return errors;
};

const buildPlanData = (body) => {
    const data = {};

    if (body.name !== undefined) {
        data.name = body.name.trim();
    }

    if (body.code !== undefined) {
        data.code = body.code.trim().toUpperCase();
    }

    if (body.description !== undefined) {
        data.description = body.description?.trim() || null;
    }

    if (body.monthlyPrice !== undefined) {
        data.monthlyPrice = String(body.monthlyPrice);
    }

    if (body.yearlyPrice !== undefined) {
        data.yearlyPrice = String(body.yearlyPrice);
    }

    if (body.currency !== undefined) {
        data.currency = body.currency.trim().toUpperCase();
    }

    if (body.maxBranches !== undefined) {
        data.maxBranches =
            body.maxBranches === null || body.maxBranches === ""
                ? null
                : Number(body.maxBranches);
    }

    if (body.maxUsers !== undefined) {
        data.maxUsers =
            body.maxUsers === null || body.maxUsers === ""
                ? null
                : Number(body.maxUsers);
    }

    if (body.trialDays !== undefined) {
        data.trialDays = Number(body.trialDays);
    }

    if (body.active !== undefined) {
        data.active = body.active;
    }

    if (body.displayOrder !== undefined) {
        data.displayOrder = Number(body.displayOrder);
    }

    return data;
};

// CREATE PLAN
export const createPlan = async (req, res) => {
    try {
        const errors = validatePlan(req.body);

        if (errors.length) {
            return res.status(400).json({
                success: false,
                message: errors.join(", "),
            });
        }

        const plan = await prisma.saasPlan.create({
            data: buildPlanData(req.body),
        });

        return res.status(201).json({
            success: true,
            message: "Plan created successfully",
            data: plan,
        });
    } catch (error) {
        return sendError(res, error, "Unable to create plan");
    }
};

// GET ALL PLANS
export const getPlans = async (req, res) => {
    try {
        const { active, search } = req.query;

        const where = {};

        if (active === "true") where.active = true;
        if (active === "false") where.active = false;

        if (search && String(search).trim()) {
            where.OR = [
                {
                    name: {
                        contains: String(search).trim(),
                    },
                },
                {
                    code: {
                        contains: String(search).trim(),
                    },
                },
            ];
        }

        const plans = await prisma.saasPlan.findMany({
            where,
            include: {
                _count: {
                    select: {
                        subscriptions: true,
                        planModules: true,
                    },
                },
            },
            orderBy: [
                { displayOrder: "asc" },
                { createdAt: "desc" },
            ],
        });

        return res.json({
            success: true,
            count: plans.length,
            data: plans,
        });
    } catch (error) {
        return sendError(res, error, "Unable to fetch plans");
    }
};

// GET PLAN BY ID
export const getPlanById = async (req, res) => {
    try {
        const plan = await prisma.saasPlan.findUnique({
            where: {
                id: req.params.id,
            },
            include: {
                planModules: {
                    include: {
                        module: true,
                    },
                },
                _count: {
                    select: {
                        subscriptions: true,
                    },
                },
            },
        });

        if (!plan) {
            return res.status(404).json({
                success: false,
                message: "Plan not found",
            });
        }

        return res.json({
            success: true,
            data: plan,
        });
    } catch (error) {
        return sendError(res, error, "Unable to fetch plan");
    }
};

// UPDATE PLAN
export const updatePlan = async (req, res) => {
    try {
        const errors = validatePlan(req.body, true);

        if (errors.length) {
            return res.status(400).json({
                success: false,
                message: errors.join(", "),
            });
        }

        if (!Object.keys(buildPlanData(req.body)).length) {
            return res.status(400).json({
                success: false,
                message: "No valid fields provided for update",
            });
        }

        const plan = await prisma.saasPlan.update({
            where: {
                id: req.params.id,
            },
            data: buildPlanData(req.body),
        });

        return res.json({
            success: true,
            message: "Plan updated successfully",
            data: plan,
        });
    } catch (error) {
        return sendError(res, error, "Unable to update plan");
    }
};

// DEACTIVATE PLAN (SAFE - NO HARD DELETE)
export const deactivatePlan = async (req, res) => {
    try {
        const existing = await prisma.saasPlan.findUnique({
            where: {
                id: req.params.id,
            },
        });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Plan not found",
            });
        }

        const plan = await prisma.saasPlan.update({
            where: {
                id: req.params.id,
            },
            data: {
                active: false,
            },
        });

        return res.json({
            success: true,
            message: "Plan deactivated successfully",
            data: plan,
        });
    } catch (error) {
        return sendError(res, error, "Unable to deactivate plan");
    }
};

// ACTIVATE PLAN
export const activatePlan = async (req, res) => {
    try {
        const existing = await prisma.saasPlan.findUnique({
            where: {
                id: req.params.id,
            },
        });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Plan not found",
            });
        }

        const plan = await prisma.saasPlan.update({
            where: {
                id: req.params.id,
            },
            data: {
                active: true,
            },
        });

        return res.json({
            success: true,
            message: "Plan activated successfully",
            data: plan,
        });
    } catch (error) {
        return sendError(res, error, "Unable to activate plan");
    }
};
