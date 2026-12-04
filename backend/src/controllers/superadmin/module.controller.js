
import prisma from "../../models/prisma.js";

const sendError = (res, error, message = "Something went wrong") => {
    console.error("SaaS Module Error:", error);

    if (error.code === "P2002") {
        return res.status(409).json({
            success: false,
            message: "Module code already exists",
        });
    }

    if (error.code === "P2025") {
        return res.status(404).json({
            success: false,
            message: "Module not found",
        });
    }

    return res.status(500).json({
        success: false,
        message,
    });
};

const validateModule = (body, isUpdate = false) => {
    const errors = [];

    if (!isUpdate || body.name !== undefined) {
        if (typeof body.name !== "string" || !body.name.trim()) {
            errors.push("Module name is required");
        }
    }

    if (!isUpdate || body.code !== undefined) {
        if (
            typeof body.code !== "string" ||
            !/^[A-Za-z0-9_-]+$/.test(body.code.trim())
        ) {
            errors.push("Valid module code is required");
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

    for (const field of ["displayOrder"]) {
        if (body[field] !== undefined) {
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

    if (body.isCore !== undefined && typeof body.isCore !== "boolean") {
        errors.push("isCore must be true or false");
    }

    return errors;
};

const buildModuleData = (body) => {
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

    if (body.active !== undefined) {
        data.active = body.active;
    }

    if (body.isCore !== undefined) {
        data.isCore = body.isCore;
    }

    if (body.displayOrder !== undefined) {
        data.displayOrder = Number(body.displayOrder);
    }

    return data;
};

// CREATE MODULE
export const createModule = async (req, res) => {
    try {
        const errors = validateModule(req.body);

        if (errors.length) {
            return res.status(400).json({
                success: false,
                message: errors.join(", "),
            });
        }

        const moduleData = await prisma.saasModule.create({
            data: buildModuleData(req.body),
        });

        return res.status(201).json({
            success: true,
            message: "Module created successfully",
            data: moduleData,
        });
    } catch (error) {
        return sendError(res, error, "Unable to create module");
    }
};

// GET ALL MODULES
export const getModules = async (req, res) => {
    try {
        const { active, search, isCore } = req.query;

        const where = {};

        if (active === "true") where.active = true;
        if (active === "false") where.active = false;

        if (isCore === "true") where.isCore = true;
        if (isCore === "false") where.isCore = false;

        if (search && String(search).trim()) {
            where.OR = [
                { name: { contains: String(search).trim() } },
                { code: { contains: String(search).trim() } },
            ];
        }

        const modules = await prisma.saasModule.findMany({
            where,
            include: {
                _count: {
                    select: {
                        planModules: true,
                        subscriptionAddons: true,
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
            count: modules.length,
            data: modules,
        });
    } catch (error) {
        return sendError(res, error, "Unable to fetch modules");
    }
};

// GET MODULE BY ID
export const getModuleById = async (req, res) => {
    try {
        const moduleData = await prisma.saasModule.findUnique({
            where: { id: req.params.id },
            include: {
                planModules: {
                    include: {
                        plan: true,
                    },
                },
                subscriptionAddons: {
                    include: {
                        subscription: {
                            include: {
                                restaurant: true,
                            },
                        },
                    },
                },
            },
        });

        if (!moduleData) {
            return res.status(404).json({
                success: false,
                message: "Module not found",
            });
        }

        return res.json({
            success: true,
            data: moduleData,
        });
    } catch (error) {
        return sendError(res, error, "Unable to fetch module");
    }
};

// UPDATE MODULE
export const updateModule = async (req, res) => {
    try {
        const errors = validateModule(req.body, true);

        if (errors.length) {
            return res.status(400).json({
                success: false,
                message: errors.join(", "),
            });
        }

        const data = buildModuleData(req.body);

        if (!Object.keys(data).length) {
            return res.status(400).json({
                success: false,
                message: "No valid fields provided for update",
            });
        }

        const moduleData = await prisma.saasModule.update({
            where: { id: req.params.id },
            data,
        });

        return res.json({
            success: true,
            message: "Module updated successfully",
            data: moduleData,
        });
    } catch (error) {
        return sendError(res, error, "Unable to update module");
    }
};

// DEACTIVATE MODULE
export const deactivateModule = async (req, res) => {
    try {
        const existing = await prisma.saasModule.findUnique({
            where: { id: req.params.id },
        });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Module not found",
            });
        }

        const moduleData = await prisma.saasModule.update({
            where: { id: req.params.id },
            data: { active: false },
        });

        return res.json({
            success: true,
            message: "Module deactivated successfully",
            data: moduleData,
        });
    } catch (error) {
        return sendError(res, error, "Unable to deactivate module");
    }
};

// ACTIVATE MODULE
export const activateModule = async (req, res) => {
    try {
        const existing = await prisma.saasModule.findUnique({
            where: { id: req.params.id },
        });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Module not found",
            });
        }

        const moduleData = await prisma.saasModule.update({
            where: { id: req.params.id },
            data: { active: true },
        });

        return res.json({
            success: true,
            message: "Module activated successfully",
            data: moduleData,
        });
    } catch (error) {
        return sendError(res, error, "Unable to activate module");
    }
};
