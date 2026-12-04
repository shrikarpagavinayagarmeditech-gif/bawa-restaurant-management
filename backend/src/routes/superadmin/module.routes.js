
import express from "express";

import {
    createModule,
    getModules,
    getModuleById,
    updateModule,
    deactivateModule,
    activateModule,
} from "../../controllers/superadmin/module.controller.js";

import {
    authMiddleware,
    superAdminOnly,
} from "../../middleware/auth.middleware.js";

const router = express.Router();

router.use(authMiddleware);
router.use(superAdminOnly);

router.post("/", createModule);
router.get("/", getModules);

router.patch("/:id/activate", activateModule);
router.patch("/:id/deactivate", deactivateModule);

router.get("/:id", getModuleById);
router.put("/:id", updateModule);

export default router;
