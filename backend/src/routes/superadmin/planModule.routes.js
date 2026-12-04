
import express from "express";

import {
    getPlanModules,
    assignModulesToPlan,
    removeModuleFromPlan,
} from "../../controllers/superadmin/planModule.controller.js";

import {
    authMiddleware,
    superAdminOnly,
} from "../../middleware/auth.middleware.js";

const router = express.Router();

router.use(authMiddleware);
router.use(superAdminOnly);

// Get modules assigned to a plan
router.get("/:planId/modules", getPlanModules);

// Assign modules to a plan
router.post("/:planId/modules", assignModulesToPlan);

// Remove a module from a plan
router.delete("/:planId/modules/:moduleId", removeModuleFromPlan);

export default router;
