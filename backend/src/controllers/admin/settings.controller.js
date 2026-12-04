
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";

const prisma = new PrismaClient();

/*
|--------------------------------------------------------------------------
| GET RESTAURANT AND BRANCH SETTINGS
|--------------------------------------------------------------------------
*/

export const getSettings = async (req, res) => {
    try {
        const restaurantId = req.user?.restaurantId;

        if (!restaurantId) {
            return res.status(403).json({
                success: false,
                message: "Restaurant access is not assigned",
            });
        }

        const restaurant = await prisma.restaurant.findUnique({
            where: { id: restaurantId },
            include: {
                restaurantsetting: true,
                branch: {
                    where: {
                        active: true,
                    },
                    include: {
                        branchsetting: true,
                    },
                    orderBy: {
                        createdAt: "desc",
                    },
                },
            },
        });

        if (!restaurant) {
            return res.status(404).json({
                success: false,
                message: "Restaurant not found",
            });
        }

        return res.status(200).json({
            success: true,
            data: {
                restaurant: {
                    id: restaurant.id,
                    name: restaurant.name,
                    code: restaurant.code,
                    email: restaurant.email,
                    phone: restaurant.phone,
                    address: restaurant.address,
                    logo: restaurant.logo,
                    gstNumber: restaurant.gstNumber,
                    settings: restaurant.restaurantsetting?.settings || {},
                },
                branches: restaurant.branch.map((branch) => ({
                    id: branch.id,
                    name: branch.name,
                    address: branch.address,
                    phone: branch.phone,
                    active: branch.active,
                    settings: branch.branchsetting?.settings || {},
                })),
            },
        });
    } catch (error) {
        console.error("Get settings error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load settings",
        });
    }
};

/*
|--------------------------------------------------------------------------
| SAVE RESTAURANT SETTINGS
|--------------------------------------------------------------------------
*/

export const saveRestaurantSettings = async (req, res) => {
    try {
        const restaurantId = req.user?.restaurantId;

        if (!restaurantId) {
            return res.status(403).json({
                success: false,
                message: "Restaurant access is not assigned",
            });
        }

        const { settings } = req.body;

        if (
            !settings ||
            typeof settings !== "object" ||
            Array.isArray(settings)
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid settings object is required",
            });
        }

        const restaurant = await prisma.restaurant.findUnique({
            where: { id: restaurantId },
            select: { id: true },
        });

        if (!restaurant) {
            return res.status(404).json({
                success: false,
                message: "Restaurant not found",
            });
        }

        await prisma.restaurantsetting.upsert({
            where: {
                restaurantId,
            },
            update: {
                settings,
            },
            create: {
                id: randomUUID(),
                restaurantId,
                settings,
            },
        });

        return res.status(200).json({
            success: true,
            message: "Restaurant settings saved successfully",
        });
    } catch (error) {
        console.error("Save restaurant settings error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to save restaurant settings",
        });
    }
};

/*
|--------------------------------------------------------------------------
| SAVE BRANCH SETTINGS
|--------------------------------------------------------------------------
*/

export const saveBranchSettings = async (req, res) => {
    try {
        const restaurantId = req.user?.restaurantId;
        const { id: branchId } = req.params;
        const { settings } = req.body;

        if (!restaurantId) {
            return res.status(403).json({
                success: false,
                message: "Restaurant access is not assigned",
            });
        }

        if (
            !settings ||
            typeof settings !== "object" ||
            Array.isArray(settings)
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid settings object is required",
            });
        }

        // Never allow access to another restaurant's branch.
        const branch = await prisma.branch.findFirst({
            where: {
                id: branchId,
                restaurantId,
                active: true,
            },
            select: {
                id: true,
            },
        });

        if (!branch) {
            return res.status(404).json({
                success: false,
                message: "Branch not found",
            });
        }

        await prisma.branchsetting.upsert({
            where: {
                branchId,
            },
            update: {
                settings,
            },
            create: {
                id: randomUUID(),
                branchId,
                settings,
            },
        });

        return res.status(200).json({
            success: true,
            message: "Branch settings saved successfully",
        });
    } catch (error) {
        console.error("Save branch settings error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to save branch settings",
        });
    }
};
