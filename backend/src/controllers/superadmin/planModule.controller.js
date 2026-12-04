
import prisma from "../../models/prisma.js";

const sendError = (res, error, message = "Something went wrong") => {
    console.error("Plan Module Error:", error);

    return res.status(500).json({
        success: false,
        message,
    });
};

const validatePlan = async (planId) => {
    return prisma.saasPlan.findUnique({
        where: { id: planId },
    });
};

const validateModules = async (moduleIds) => {
    return prisma.saasModule.findMany({
        where: {
            id: { in: moduleIds },
            active: true,
        },
    });
};

// GET MODULES ASSIGNED TO A PLAN
export const getPlanModules = async (req, res) => {
    try {
        const { planId } = req.params;

        const plan = await validatePlan(planId);

        if (!plan) {
            return res.status(404).json({
                success: false,
                message: "Plan not found",
            });
        }

        const assignments = await prisma.planModule.findMany({
            where: { planId },
            include: {
                module: true,
                plan: {
                    select: {
                        id: true,
                        name: true,
                        code: true,
                    },
                },
            },
            orderBy: {
                createdAt: "asc",
            },
        });

        return res.json({
            success: true,
            plan: {
                id: plan.id,
                name: plan.name,
                code: plan.code,
            },
            count: assignments.length,
            data: assignments,
        });
    } catch (error) {
        return sendError(res, error, "Unable to fetch plan modules");
    }
};

// ASSIGN MODULES TO A PLAN
// This adds modules without removing existing assignments.
export const assignModulesToPlan = async (req, res) => {
    try {
        const { planId } = req.params;
        const { moduleIds } = req.body;

        if (
            !Array.isArray(moduleIds) ||
            moduleIds.length === 0 ||
            moduleIds.some(
                (id) => typeof id !== "string" || !id.trim()
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "moduleIds must be a non-empty array of valid IDs",
            });
        }

        const uniqueModuleIds = [...new Set(moduleIds.map((id) => id.trim()))];

        const plan = await validatePlan(planId);

        if (!plan) {
            return res.status(404).json({
                success: false,
                message: "Plan not found",
            });
        }

        if (!plan.active) {
            return res.status(400).json({
                success: false,
                message: "Cannot assign modules to an inactive plan",
            });
        }

        const modules = await validateModules(uniqueModuleIds);

        if (modules.length !== uniqueModuleIds.length) {
            return res.status(400).json({
                success: false,
                message: "One or more modules do not exist or are inactive",
            });
        }

        await prisma.planModule.createMany({
            data: uniqueModuleIds.map((moduleId) => ({
                planId,
                moduleId,
            })),
            skipDuplicates: true,
        });

        const assignments = await prisma.planModule.findMany({
            where: { planId },
            include: {
                module: true,
            },
            orderBy: {
                createdAt: "asc",
            },
        });

        return res.status(201).json({
            success: true,
            message: "Modules assigned to plan successfully",
            count: assignments.length,
            data: assignments,
        });
    } catch (error) {
        return sendError(res, error, "Unable to assign modules to plan");
    }
};

// REMOVE A MODULE FROM A PLAN
export const removeModuleFromPlan = async (req, res) => {
    try {
        const { planId, moduleId } = req.params;

        const plan = await validatePlan(planId);

        if (!plan) {
            return res.status(404).json({
                success: false,
                message: "Plan not found",
            });
        }

        const assignment = await prisma.planModule.findFirst({
            where: {
                planId,
                moduleId,
            },
        });

        if (!assignment) {
            return res.status(404).json({
                success: false,
                message: "Module is not assigned to this plan",
            });
        }

        await prisma.planModule.delete({
            where: {
                id: assignment.id,
            },
        });

        return res.json({
            success: true,
            message: "Module removed from plan successfully",
        });
    } catch (error) {
        return sendError(res, error, "Unable to remove module from plan");
    }
};
