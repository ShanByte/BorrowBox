import express, { Router } from "express";

import {
  deductDeposit,
  initiatePayment,
  initiateSubscriptionPayment,
  initiateRefund,
  releaseDeposit,
  verifyPayment,
  webhookHandler
} from "../controllers/payment.controller";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();

router.post("/payments/initiate", authenticate, requireRole("RENTER"), initiatePayment);
router.post(
  "/payments/subscription/initiate",
  authenticate,
  requireRole("RENTER"),
  initiateSubscriptionPayment
);
router.post("/payments/verify", authenticate, verifyPayment);

// The webhook is also mounted directly in app.ts before express.json()
// so the raw request body is available for signature verification.
router.post("/payments/webhook", express.raw({ type: "application/json" }), webhookHandler);

router.post("/admin/payments/refund", authenticate, requireRole("ADMIN"), initiateRefund);
router.post("/payments/deposit/release", authenticate, requireRole("ADMIN"), releaseDeposit);
router.post("/payments/deposit/deduct", authenticate, requireRole("ADMIN"), deductDeposit);

export default router;
