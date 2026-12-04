
import express from "express";

import {
  createSubscription,
  getSubscriptions,
  getSubscriptionById,
  updateSubscriptionStatus,
  renewSubscription,
} from "../../controllers/superadmin/subscription.controller.js";

import {
  authMiddleware,
  superAdminOnly,
} from "../../middleware/auth.middleware.js";

const router = express.Router();

router.use(authMiddleware);
router.use(superAdminOnly);

// Create subscription
router.post("/", createSubscription);

// Get all subscriptions
router.get("/", getSubscriptions);

// Get subscription by ID
router.get("/:id", getSubscriptionById);

// Update subscription status
router.patch("/:id/status", updateSubscriptionStatus);

// Renew subscription
router.post("/:id/renew", renewSubscription);

export default router;
