
import express from "express";

import {
    getSettings,
    saveRestaurantSettings,
    saveBranchSettings,
} from "../../controllers/admin/settings.controller.js";

import {
    authMiddleware,
    adminOnly,
} from "../../middleware/auth.middleware.js";

const router = express.Router();

router.use(authMiddleware);
router.use(adminOnly);

router.get("/", getSettings);

router.put("/restaurant", saveRestaurantSettings);

router.put("/branches/:id", saveBranchSettings);

export default router;
