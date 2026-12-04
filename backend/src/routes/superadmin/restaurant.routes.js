
import express from "express";

import {
    getDashboard,
    createRestaurant,
    getRestaurants,
    updateRestaurant,
    getRestaurantBranches,
    createRestaurantBranch,
    updateBranch,
    getRestaurantAdmins,
    createRestaurantAdmin,
    updateAdmin,
    getRestaurantSettings,
    saveRestaurantSettings,
    saveBranchSettings,
} from "../../controllers/superadmin/restaurant.controller.js";

import {
    authMiddleware,
    superAdminOnly,
} from "../../middleware/auth.middleware.js";

const router = express.Router();

// All routes require SUPER_ADMIN authentication
router.use(authMiddleware);
router.use(superAdminOnly);

// Dashboard
router.get("/dashboard", getDashboard);

// Restaurant management
router.post("/restaurants", createRestaurant);
router.get("/restaurants", getRestaurants);
router.put("/restaurants/:id", updateRestaurant);

// Branch management
router.get("/restaurants/:id/branches", getRestaurantBranches);
router.post("/restaurants/:id/branches", createRestaurantBranch);
router.put("/branches/:id", updateBranch);

// Admin management
router.get("/restaurants/:id/admins", getRestaurantAdmins);
router.post("/restaurants/:id/admins", createRestaurantAdmin);
router.put("/admins/:id", updateAdmin);

// Settings
router.get("/restaurants/:id/settings", getRestaurantSettings);
router.put("/restaurants/:id/settings", saveRestaurantSettings);
router.put("/branches/:id/settings", saveBranchSettings);

export default router;
