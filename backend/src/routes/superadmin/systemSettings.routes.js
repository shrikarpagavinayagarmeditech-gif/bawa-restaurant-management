
import express from "express";

import {
    getSystemSettings,
    getSystemSettingByKey,
    saveSystemSetting,
} from "../../controllers/superadmin/systemSettings.controller.js";

import {
    authMiddleware,
    superAdminOnly,
} from "../../middleware/auth.middleware.js";

const router = express.Router();

// SUPER ADMIN ONLY
router.use(authMiddleware);
router.use(superAdminOnly);

// GET ALL SETTINGS
router.get("/", getSystemSettings);

// GET SETTING BY KEY
router.get("/:key", getSystemSettingByKey);

// CREATE OR UPDATE SETTING
router.put("/:key", saveSystemSetting);

export default router;
