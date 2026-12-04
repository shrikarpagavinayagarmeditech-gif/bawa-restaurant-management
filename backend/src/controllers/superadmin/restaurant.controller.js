
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import prisma from "../../models/prisma.js";

const DEFAULT_RESTAURANT_SETTINGS = {
    currency: "INR",
    currencySymbol: "₹",
    gstEnabled: true,
    defaultGstRate: 5,
    invoicePrefix: "INV",
    receiptFooter: "Thank you! Visit again.",
};

const DEFAULT_BRANCH_SETTINGS = {
    printerEnabled: false,
    printerName: "",
    paperWidth: "80mm",
    allowDiscount: true,
    allowHoldBills: true,
    allowSplitPayment: true,
};

const sendError = (res, error, message = "Something went wrong") => {
    console.error("SuperAdmin Restaurant Error:", error);

    if (error?.code === "P2002") {
        return res.status(409).json({
            success: false,
            message: "Restaurant code or username already exists.",
        });
    }

    if (error?.code === "P2025") {
        return res.status(404).json({
            success: false,
            message: "Requested record was not found.",
        });
    }

    return res.status(500).json({
        success: false,
        message,
    });
};

const getRestaurant = async (restaurantId) => {
    return prisma.restaurant.findUnique({
        where: { id: restaurantId },
    });
};

/*
|--------------------------------------------------------------------------
| DASHBOARD SUMMARY
|--------------------------------------------------------------------------
| GET /api/superadmin/dashboard
*/
export const getDashboard = async (req, res) => {
    try {
        const [
            restaurants,
            activeRestaurants,
            branches,
            admins,
        ] = await Promise.all([
            prisma.restaurant.count(),
            prisma.restaurant.count({ where: { active: true } }),
            prisma.branch.count(),
            prisma.user.count({
                where: {
                    role: "ADMIN",
                    restaurantId: { not: null },
                },
            }),
        ]);

        return res.json({
            success: true,
            data: {
                restaurants,
                activeRestaurants,
                branches,
                admins,
            },
        });
    } catch (error) {
        return sendError(res, error, "Unable to load dashboard");
    }
};

/*
|--------------------------------------------------------------------------
| CREATE RESTAURANT + FIRST ADMIN
|--------------------------------------------------------------------------
| POST /api/superadmin/restaurants
*/
export const createRestaurant = async (req, res) => {
    try {
        const {
            name,
            code,
            email,
            phone,
            address,
            gstNumber,
            adminUsername,
            adminPassword,
        } = req.body;

        if (
            !name?.trim() ||
            !code?.trim() ||
            !adminUsername?.trim() ||
            !adminPassword
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Restaurant name, code, Admin username and password are required.",
            });
        }

        if (adminPassword.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Admin password must contain at least 8 characters.",
            });
        }

        const normalizedCode = code.trim().toUpperCase();
        const normalizedUsername = adminUsername.trim();

        const existingRestaurant = await prisma.restaurant.findUnique({
            where: { code: normalizedCode },
        });

        if (existingRestaurant) {
            return res.status(409).json({
                success: false,
                message: "Restaurant code already exists.",
            });
        }

        const existingUser = await prisma.user.findUnique({
            where: { username: normalizedUsername },
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Admin username already exists.",
            });
        }

        const passwordHash = await bcrypt.hash(adminPassword, 12);

        const result = await prisma.$transaction(async (tx) => {
            const restaurant = await tx.restaurant.create({
                data: {
                    id: randomUUID(),
                    name: name.trim(),
                    code: normalizedCode,
                    email: email?.trim() || null,
                    phone: phone?.trim() || null,
                    address: address?.trim() || null,
                    gstNumber: gstNumber?.trim() || null,
                    active: true,
                },
            });

            const admin = await tx.user.create({
                data: {
                    username: normalizedUsername,
                    passwordHash,
                    role: "ADMIN",
                    active: true,
                    restaurantId: restaurant.id,
                    branchId: null,
                },
                select: {
                    id: true,
                    username: true,
                    role: true,
                    active: true,
                    restaurantId: true,
                },
            });

            await tx.restaurantsetting.create({
                data: {
                    id: randomUUID(),
                    restaurantId: restaurant.id,
                    settings: DEFAULT_RESTAURANT_SETTINGS,
                },
            });

            return { restaurant, admin };
        });

        return res.status(201).json({
            success: true,
            message: "Restaurant and first Admin created successfully.",
            data: result,
        });
    } catch (error) {
        return sendError(res, error, "Unable to create restaurant");
    }
};

/*
|--------------------------------------------------------------------------
| GET ALL RESTAURANTS
|--------------------------------------------------------------------------
| GET /api/superadmin/restaurants
*/
export const getRestaurants = async (req, res) => {
    try {
        const restaurants = await prisma.restaurant.findMany({
            orderBy: { createdAt: "desc" },
            include: {
                _count: {
                    select: {
                        branch: true,
                        user: true,
                    },
                },
            },
        });

        const data = restaurants.map((restaurant) => ({
            ...restaurant,
            branchCount: restaurant._count.branch,
            userCount: restaurant._count.user,
            _count: undefined,
        }));

        return res.json({
            success: true,
            data,
        });
    } catch (error) {
        return sendError(res, error, "Unable to load restaurants");
    }
};

/*
|--------------------------------------------------------------------------
| UPDATE / ACTIVATE / DEACTIVATE RESTAURANT
|--------------------------------------------------------------------------
| PUT /api/superadmin/restaurants/:id
*/
export const updateRestaurant = async (req, res) => {
    try {
        const { id } = req.params;
        const { active, name, email, phone, address, gstNumber } = req.body;

        const existing = await getRestaurant(id);

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Restaurant not found.",
            });
        }

        const data = {};

        if (typeof active === "boolean") data.active = active;
        if (typeof name === "string" && name.trim()) data.name = name.trim();
        if (typeof email === "string") data.email = email.trim() || null;
        if (typeof phone === "string") data.phone = phone.trim() || null;
        if (typeof address === "string") data.address = address.trim() || null;
        if (typeof gstNumber === "string") {
            data.gstNumber = gstNumber.trim() || null;
        }

        if (!Object.keys(data).length) {
            return res.status(400).json({
                success: false,
                message: "No valid fields provided for update.",
            });
        }

        const restaurant = await prisma.restaurant.update({
            where: { id },
            data,
        });

        return res.json({
            success: true,
            message: "Restaurant updated successfully.",
            data: restaurant,
        });
    } catch (error) {
        return sendError(res, error, "Unable to update restaurant");
    }
};

/*
|--------------------------------------------------------------------------
| GET RESTAURANT BRANCHES
|--------------------------------------------------------------------------
| GET /api/superadmin/restaurants/:id/branches
*/
export const getRestaurantBranches = async (req, res) => {
    try {
        const { id } = req.params;

        const restaurant = await getRestaurant(id);

        if (!restaurant) {
            return res.status(404).json({
                success: false,
                message: "Restaurant not found.",
            });
        }

        const branches = await prisma.branch.findMany({
            where: { restaurantId: id },
            orderBy: { createdAt: "desc" },
            include: {
                _count: {
                    select: { user: true },
                },
            },
        });

        return res.json({
            success: true,
            data: branches.map((branch) => ({
                ...branch,
                userCount: branch._count.user,
                _count: undefined,
            })),
        });
    } catch (error) {
        return sendError(res, error, "Unable to load branches");
    }
};

/*
|--------------------------------------------------------------------------
| CREATE BRANCH
|--------------------------------------------------------------------------
| POST /api/superadmin/restaurants/:id/branches
|--------------------------------------------------------------------------
| Branch login is created only when both username and password are supplied.
*/
export const createRestaurantBranch = async (req, res) => {
    try {
        const { id: restaurantId } = req.params;

        const {
            name,
            address,
            phone,
            gstNumber,
            username,
            password,
        } = req.body;

        if (!name?.trim() || !address?.trim() || !phone?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Branch name, address and phone are required.",
            });
        }

        if ((username && !password) || (!username && password)) {
            return res.status(400).json({
                success: false,
                message: "Provide both branch username and password.",
            });
        }

        if (password && password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Branch password must contain at least 8 characters.",
            });
        }

        const restaurant = await getRestaurant(restaurantId);

        if (!restaurant) {
            return res.status(404).json({
                success: false,
                message: "Restaurant not found.",
            });
        }

        if (!restaurant.active) {
            return res.status(400).json({
                success: false,
                message: "Cannot add a branch to an inactive restaurant.",
            });
        }

        if (username) {
            const existingUser = await prisma.user.findUnique({
                where: { username: username.trim() },
            });

            if (existingUser) {
                return res.status(409).json({
                    success: false,
                    message: "Branch username already exists.",
                });
            }
        }

        const passwordHash = password
            ? await bcrypt.hash(password, 12)
            : null;

        const result = await prisma.$transaction(async (tx) => {
            const branch = await tx.branch.create({
                data: {
                    id: randomUUID(),
                    name: name.trim(),
                    address: address.trim(),
                    phone: phone.trim(),
                    gstNumber: gstNumber?.trim() || null,
                    restaurantId,
                    active: true,
                },
            });

            if (username && passwordHash) {
                await tx.user.create({
                    data: {
                        username: username.trim(),
                        passwordHash,
                        role: "BRANCH",
                        active: true,
                        restaurantId,
                        branchId: branch.id,
                    },
                });
            }

            await tx.branchsetting.create({
                data: {
                    id: randomUUID(),
                    branchId: branch.id,
                    settings: DEFAULT_BRANCH_SETTINGS,
                },
            });

            return branch;
        });

        return res.status(201).json({
            success: true,
            message: "Branch created successfully.",
            data: result,
        });
    } catch (error) {
        return sendError(res, error, "Unable to create branch");
    }
};

/*
|--------------------------------------------------------------------------
| UPDATE BRANCH STATUS
|--------------------------------------------------------------------------
| PUT /api/superadmin/branches/:id
*/
export const updateBranch = async (req, res) => {
    try {
        const { id } = req.params;
        const { active, name, address, phone, gstNumber } = req.body;

        const existing = await prisma.branch.findUnique({
            where: { id },
            include: { restaurant: true },
        });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Branch not found.",
            });
        }

        const data = {};

        if (typeof active === "boolean") data.active = active;
        if (typeof name === "string" && name.trim()) data.name = name.trim();
        if (typeof address === "string" && address.trim()) {
            data.address = address.trim();
        }
        if (typeof phone === "string" && phone.trim()) {
            data.phone = phone.trim();
        }
        if (typeof gstNumber === "string") {
            data.gstNumber = gstNumber.trim() || null;
        }

        if (active === true && !existing.restaurant.active) {
            return res.status(400).json({
                success: false,
                message: "Activate the restaurant before activating its branch.",
            });
        }

        const branch = await prisma.branch.update({
            where: { id },
            data,
        });

        return res.json({
            success: true,
            message: "Branch updated successfully.",
            data: branch,
        });
    } catch (error) {
        return sendError(res, error, "Unable to update branch");
    }
};

/*
|--------------------------------------------------------------------------
| GET RESTAURANT ADMINS
|--------------------------------------------------------------------------
| GET /api/superadmin/restaurants/:id/admins
*/
export const getRestaurantAdmins = async (req, res) => {
    try {
        const { id } = req.params;

        const restaurant = await getRestaurant(id);

        if (!restaurant) {
            return res.status(404).json({
                success: false,
                message: "Restaurant not found.",
            });
        }

        const admins = await prisma.user.findMany({
            where: {
                restaurantId: id,
                role: "ADMIN",
            },
            select: {
                id: true,
                username: true,
                role: true,
                active: true,
                restaurantId: true,
                createdAt: true,
            },
            orderBy: { createdAt: "desc" },
        });

        return res.json({
            success: true,
            data: admins,
        });
    } catch (error) {
        return sendError(res, error, "Unable to load Admin accounts");
    }
};

/*
|--------------------------------------------------------------------------
| CREATE ADDITIONAL ADMIN
|--------------------------------------------------------------------------
| POST /api/superadmin/restaurants/:id/admins
*/
export const createRestaurantAdmin = async (req, res) => {
    try {
        const { id: restaurantId } = req.params;
        const { username, password } = req.body;

        if (!username?.trim() || !password) {
            return res.status(400).json({
                success: false,
                message: "Username and password are required.",
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters.",
            });
        }

        const restaurant = await getRestaurant(restaurantId);

        if (!restaurant) {
            return res.status(404).json({
                success: false,
                message: "Restaurant not found.",
            });
        }

        if (!restaurant.active) {
            return res.status(400).json({
                success: false,
                message: "Cannot create an Admin for an inactive restaurant.",
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const admin = await prisma.user.create({
            data: {
                username: username.trim(),
                passwordHash,
                role: "ADMIN",
                active: true,
                restaurantId,
                branchId: null,
            },
            select: {
                id: true,
                username: true,
                role: true,
                active: true,
                restaurantId: true,
                createdAt: true,
            },
        });

        return res.status(201).json({
            success: true,
            message: "Admin account created successfully.",
            data: admin,
        });
    } catch (error) {
        return sendError(res, error, "Unable to create Admin");
    }
};

/*
|--------------------------------------------------------------------------
| ACTIVATE / DEACTIVATE ADMIN
|--------------------------------------------------------------------------
| PUT /api/superadmin/admins/:id
*/
export const updateAdmin = async (req, res) => {
    try {
        const { id } = req.params;
        const { active } = req.body;

        if (typeof active !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "A valid active value is required.",
            });
        }

        const existing = await prisma.user.findFirst({
            where: {
                id,
                role: "ADMIN",
                restaurantId: { not: null },
            },
            include: { restaurant: true },
        });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Restaurant Admin not found.",
            });
        }

        if (active && !existing.restaurant?.active) {
            return res.status(400).json({
                success: false,
                message: "Activate the restaurant before activating its Admin.",
            });
        }

        const admin = await prisma.user.update({
            where: { id },
            data: { active },
            select: {
                id: true,
                username: true,
                role: true,
                active: true,
                restaurantId: true,
            },
        });

        return res.json({
            success: true,
            message: "Admin status updated successfully.",
            data: admin,
        });
    } catch (error) {
        return sendError(res, error, "Unable to update Admin");
    }
};

/*
|--------------------------------------------------------------------------
| GET RESTAURANT + BRANCH SETTINGS
|--------------------------------------------------------------------------
| GET /api/superadmin/restaurants/:id/settings
*/
export const getRestaurantSettings = async (req, res) => {
    try {
        const { id } = req.params;

        const restaurant = await getRestaurant(id);

        if (!restaurant) {
            return res.status(404).json({
                success: false,
                message: "Restaurant not found.",
            });
        }

        const [restaurantSetting, branches] = await Promise.all([
            prisma.restaurantsetting.findUnique({
                where: { restaurantId: id },
            }),
            prisma.branch.findMany({
                where: { restaurantId: id },
                select: {
                    id: true,
                    name: true,
                    active: true,
                    branchsetting: {
                        select: { settings: true },
                    },
                },
                orderBy: { createdAt: "asc" },
            }),
        ]);

        return res.json({
            success: true,
            data: {
                restaurant: {
                    id: restaurant.id,
                    name: restaurant.name,
                    settings:
                        restaurantSetting?.settings || DEFAULT_RESTAURANT_SETTINGS,
                },
                branches: branches.map((branch) => ({
                    id: branch.id,
                    name: branch.name,
                    active: branch.active,
                    settings:
                        branch.branchsetting?.settings || DEFAULT_BRANCH_SETTINGS,
                })),
            },
        });
    } catch (error) {
        return sendError(res, error, "Unable to load settings");
    }
};

/*
|--------------------------------------------------------------------------
| SAVE RESTAURANT SETTINGS
|--------------------------------------------------------------------------
| PUT /api/superadmin/restaurants/:id/settings
*/
export const saveRestaurantSettings = async (req, res) => {
    try {
        const { id: restaurantId } = req.params;
        const { settings } = req.body;

        if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
            return res.status(400).json({
                success: false,
                message: "Valid settings object is required.",
            });
        }

        const restaurant = await getRestaurant(restaurantId);

        if (!restaurant) {
            return res.status(404).json({
                success: false,
                message: "Restaurant not found.",
            });
        }

        const saved = await prisma.restaurantsetting.upsert({
            where: { restaurantId },
            create: {
                id: randomUUID(),
                restaurantId,
                settings,
            },
            update: { settings },
        });

        return res.json({
            success: true,
            message: "Restaurant settings saved successfully.",
            data: saved,
        });
    } catch (error) {
        return sendError(res, error, "Unable to save restaurant settings");
    }
};

/*
|--------------------------------------------------------------------------
| SAVE BRANCH SETTINGS
|--------------------------------------------------------------------------
| PUT /api/superadmin/branches/:id/settings
*/
export const saveBranchSettings = async (req, res) => {
    try {
        const { id: branchId } = req.params;
        const { settings } = req.body;

        if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
            return res.status(400).json({
                success: false,
                message: "Valid settings object is required.",
            });
        }

        const branch = await prisma.branch.findUnique({
            where: { id: branchId },
        });

        if (!branch) {
            return res.status(404).json({
                success: false,
                message: "Branch not found.",
            });
        }

        const saved = await prisma.branchsetting.upsert({
            where: { branchId },
            create: {
                id: randomUUID(),
                branchId,
                settings,
            },
            update: { settings },
        });

        return res.json({
            success: true,
            message: "Branch settings saved successfully.",
            data: saved,
        });
    } catch (error) {
        return sendError(res, error, "Unable to save branch settings");
    }
};
