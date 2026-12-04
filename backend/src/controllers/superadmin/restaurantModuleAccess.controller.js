
import prisma from "../../models/prisma.js";

/*
|--------------------------------------------------------------------------
| Helpers
|--------------------------------------------------------------------------
*/

const sendError = (res, error, message = "Something went wrong") => {
    console.error("Restaurant Module Access Error:", error);

    return res.status(500).json({
        success: false,
        message,
    });
};

const isDateActive = (startDate, endDate, now) => {
    if (startDate && startDate > now) return false;
    if (endDate && endDate < now) return false;
    return true;
};

/*
|--------------------------------------------------------------------------
| Get effective subscription for a restaurant
|--------------------------------------------------------------------------
*/

const getEffectiveSubscription = async (restaurantId) => {
    const now = new Date();

    const subscriptions = await prisma.restaurantSubscription.findMany({
        where: {
            restaurantId,
            status: {
                in: ["ACTIVE", "TRIAL", "GRACE"],
            },
        },
        include: {
            plan: {
                include: {
                    planModules: {
                        include: {
                            module: true,
                        },
                    },
                },
            },
            addons: {
                include: {
                    module: true,
                },
            },
        },
        orderBy: {
            createdAt: "desc",
        },
    });

    for (const subscription of subscriptions) {
        if (
            subscription.startDate &&
            subscription.startDate > now
        ) {
            continue;
        }

        if (subscription.status === "GRACE") {
            if (
                !subscription.graceEndsAt ||
                subscription.graceEndsAt < now
            ) {
                continue;
            }
        } else if (
            subscription.endDate &&
            subscription.endDate < now
        ) {
            continue;
        }

        return subscription;
    }

    return null;
};

/*
|--------------------------------------------------------------------------
| GET RESTAURANT MODULE ACCESS
|--------------------------------------------------------------------------
| GET /api/superadmin/restaurants/:id/module-access
|--------------------------------------------------------------------------
*/

export const getRestaurantModuleAccess = async (req, res) => {
    try {
        const restaurantId = req.params.id;
        const now = new Date();

        const restaurant = await prisma.restaurant.findUnique({
            where: { id: restaurantId },
            select: {
                id: true,
                name: true,
                code: true,
                active: true,
            },
        });

        if (!restaurant) {
            return res.status(404).json({
                success: false,
                message: "Restaurant not found",
            });
        }

        const [modules, subscription, overrides] = await Promise.all([
            prisma.saasModule.findMany({
                where: { active: true },
                orderBy: [
                    { displayOrder: "asc" },
                    { name: "asc" },
                ],
            }),

            getEffectiveSubscription(restaurantId),

            prisma.restaurantModuleAccess.findMany({
                where: { restaurantId },
            }),
        ]);

        const planModuleIds = new Set(
            subscription?.plan?.planModules.map(
                (item) => item.moduleId
            ) || []
        );

        const addonModuleIds = new Set(
            subscription?.addons
                .filter((addon) => {
                    return (
                        addon.active &&
                        isDateActive(
                            addon.startDate,
                            addon.endDate,
                            now
                        )
                    );
                })
                .map((addon) => addon.moduleId) || []
        );

        const overrideMap = new Map(
            overrides.map((item) => [item.moduleId, item])
        );

        const data = modules.map((module) => {
            const planIncluded = planModuleIds.has(module.id);
            const addonIncluded = addonModuleIds.has(module.id);

            const savedOverride = overrideMap.get(module.id);

            const overrideActive =
                savedOverride &&
                (
                    !savedOverride.expiresAt ||
                    savedOverride.expiresAt > now
                );

            const baseAccess =
                module.isCore ||
                planIncluded ||
                addonIncluded;

            const effectiveAccess =
                restaurant.active &&
                !!subscription &&
                (
                    overrideActive
                        ? savedOverride.enabled
                        : baseAccess
                );

            return {
                id: module.id,
                name: module.name,
                code: module.code,
                description: module.description,
                isCore: module.isCore,

                planIncluded,
                addonIncluded,

                override: overrideActive
                    ? {
                        id: savedOverride.id,
                        enabled: savedOverride.enabled,
                        reason: savedOverride.reason,
                        expiresAt: savedOverride.expiresAt,
                    }
                    : null,

                enabled: effectiveAccess,

                accessSource: !restaurant.active
                    ? "RESTAURANT_INACTIVE"
                    : !subscription
                        ? "NO_ACTIVE_SUBSCRIPTION"
                        : overrideActive
                            ? "SUPER_ADMIN_OVERRIDE"
                            : module.isCore
                                ? "CORE"
                                : planIncluded
                                    ? "PLAN"
                                    : addonIncluded
                                        ? "ADDON"
                                        : "NOT_INCLUDED",
            };
        });

        return res.json({
            success: true,
            data: {
                restaurant,
                subscription: subscription
                    ? {
                        id: subscription.id,
                        status: subscription.status,
                        plan: {
                            id: subscription.plan.id,
                            name: subscription.plan.name,
                            code: subscription.plan.code,
                        },
                        startDate: subscription.startDate,
                        endDate: subscription.endDate,
                        graceEndsAt: subscription.graceEndsAt,
                    }
                    : null,
                subscriptionActive: !!subscription,
                modules: data,
            },
        });
    } catch (error) {
        console.error("GET RESTAURANT MODULE ACCESS ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load restaurant module access",
            error: error.message,
        });
    }
};

/*
|--------------------------------------------------------------------------
| CREATE / UPDATE SUPER ADMIN MODULE OVERRIDE
|--------------------------------------------------------------------------
| PUT /api/superadmin/restaurants/:id/module-access/:moduleId
|--------------------------------------------------------------------------
*/

export const saveRestaurantModuleOverride = async (req, res) => {
    try {
        const { id: restaurantId, moduleId } = req.params;

        const { enabled, reason, expiresAt } = req.body;

        if (typeof enabled !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "enabled must be true or false",
            });
        }

        if (
            reason !== undefined &&
            reason !== null &&
            typeof reason !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Reason must be a string",
            });
        }

        let parsedExpiry = null;

        if (expiresAt !== undefined && expiresAt !== null && expiresAt !== "") {
            parsedExpiry = new Date(expiresAt);

            if (Number.isNaN(parsedExpiry.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid expiry date",
                });
            }

            if (parsedExpiry <= new Date()) {
                return res.status(400).json({
                    success: false,
                    message: "Expiry date must be in the future",
                });
            }
        }

        const [restaurant, module] = await Promise.all([
            prisma.restaurant.findUnique({
                where: { id: restaurantId },
                select: {
                    id: true,
                    name: true,
                    active: true,
                },
            }),

            prisma.saasModule.findUnique({
                where: { id: moduleId },
            }),
        ]);

        if (!restaurant) {
            return res.status(404).json({
                success: false,
                message: "Restaurant not found",
            });
        }

        if (!module || !module.active) {
            return res.status(404).json({
                success: false,
                message: "Active module not found",
            });
        }

        const override = await prisma.restaurantModuleAccess.upsert({
            where: {
                restaurantId_moduleId: {
                    restaurantId,
                    moduleId,
                },
            },

            create: {
                restaurantId,
                moduleId,
                enabled,
                reason: reason?.trim() || null,
                expiresAt: parsedExpiry,
                grantedByUserId: req.user.id,
            },

            update: {
                enabled,
                reason: reason?.trim() || null,
                expiresAt: parsedExpiry,
                grantedByUserId: req.user.id,
            },

            include: {
                module: true,
                grantedBy: {
                    select: {
                        id: true,
                        username: true,
                    },
                },
            },
        });

        return res.json({
            success: true,
            message: enabled
                ? "Module enabled for restaurant successfully"
                : "Module disabled for restaurant successfully",
            data: override,
        });
    } catch (error) {
        return sendError(
            res,
            error,
            "Unable to save restaurant module override"
        );
    }
};

/*
|--------------------------------------------------------------------------
| REMOVE SUPER ADMIN OVERRIDE
|--------------------------------------------------------------------------
| DELETE /api/superadmin/restaurants/:id/module-access/:moduleId
|--------------------------------------------------------------------------
| Removing override restores plan/add-on/core access.
|--------------------------------------------------------------------------
*/

export const removeRestaurantModuleOverride = async (req, res) => {
    try {
        const { id: restaurantId, moduleId } = req.params;

        const existing = await prisma.restaurantModuleAccess.findUnique({
            where: {
                restaurantId_moduleId: {
                    restaurantId,
                    moduleId,
                },
            },
        });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Module override not found",
            });
        }

        await prisma.restaurantModuleAccess.delete({
            where: {
                restaurantId_moduleId: {
                    restaurantId,
                    moduleId,
                },
            },
        });

        return res.json({
            success: true,
            message: "Module override removed. Default plan access restored.",
        });
    } catch (error) {
        return sendError(
            res,
            error,
            "Unable to remove restaurant module override"
        );
    }
};
