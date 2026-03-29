import { Router } from "express";

import {
  createSavedAddressHandler,
  deleteSavedAddressHandler,
  getRenterProfileHandler,
  getRenterReviewStatusHandler,
  getRenterSubscriptionSummaryHandler,
  listSavedAddressesHandler,
  submitRenterReviewHandler,
  updateRenterProfileHandler,
  updateSavedAddressHandler
} from "../controllers/renter.controller";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();

router.get("/member/renter/profile", authenticate, requireRole("RENTER"), getRenterProfileHandler);
router.patch(
  "/member/renter/profile",
  authenticate,
  requireRole("RENTER"),
  updateRenterProfileHandler
);

router.get(
  "/member/renter/addresses",
  authenticate,
  requireRole("RENTER"),
  listSavedAddressesHandler
);
router.post(
  "/member/renter/addresses",
  authenticate,
  requireRole("RENTER"),
  createSavedAddressHandler
);
router.patch(
  "/member/renter/addresses/:id",
  authenticate,
  requireRole("RENTER"),
  updateSavedAddressHandler
);
router.delete(
  "/member/renter/addresses/:id",
  authenticate,
  requireRole("RENTER"),
  deleteSavedAddressHandler
);

router.get(
  "/member/renter/subscription",
  authenticate,
  requireRole("RENTER"),
  getRenterSubscriptionSummaryHandler
);

router.get(
  "/member/renter/orders/:orderId/review",
  authenticate,
  requireRole("RENTER"),
  getRenterReviewStatusHandler
);
router.post(
  "/member/renter/orders/:orderId/review",
  authenticate,
  requireRole("RENTER"),
  submitRenterReviewHandler
);

export default router;
