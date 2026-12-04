
import express from "express";

import {
    createPlan,
    getPlans,
    getPlanById,
    updatePlan,
    deactivatePlan,
    activatePlan,
} from "../../controllers/superadmin/plan.controller.js";

import {
    authMiddleware,
    superAdminOnly,
} from "../../middleware/auth.middleware.js";

const router = express.Router();

// SUPER ADMIN ONLY
router.use(authMiddleware);
router.use(superAdminOnly);

// CREATE
router.post("/", createPlan);

// GET ALL
router.get("/", getPlans);

// ACTIVATE / DEACTIVATE
router.patch("/:id/activate", activatePlan);
router.patch("/:id/deactivate", deactivatePlan);

// GET BY ID
router.get("/:id", getPlanById);

// UPDATE
router.put("/:id", updatePlan);

export default router;
