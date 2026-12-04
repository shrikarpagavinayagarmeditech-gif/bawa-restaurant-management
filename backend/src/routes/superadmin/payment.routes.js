
import express from "express";

import {
    createPayment,
    getPayments,
    getPaymentById,
    verifyPayment,
    rejectPayment,
} from "../../controllers/superadmin/payment.controller.js";

import {
    authMiddleware,
    superAdminOnly,
} from "../../middleware/auth.middleware.js";

const router = express.Router();

router.use(authMiddleware);
router.use(superAdminOnly);

// Create payment
router.post("/", createPayment);

// Get all payments
router.get("/", getPayments);

// Get payment by ID
router.get("/:id", getPaymentById);

// Verify payment
router.patch("/:id/verify", verifyPayment);

// Reject payment
router.patch("/:id/reject", rejectPayment);

export default router;
