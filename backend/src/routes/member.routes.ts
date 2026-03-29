import { Router } from "express";

import {
  getMyDeliveryJobsHandler,
  getOwnerEarningsHandler,
  getOwnerOverviewHandler,
  getMyKycHandler,
  getOwnedToolHandler,
  listOwnedToolsHandler,
  submitMyKycHandler,
  updateMyDeliveryJobStatusHandler
} from "../controllers/member.controller";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();

router.get("/member/tools", authenticate, requireRole("OWNER"), listOwnedToolsHandler);
router.get("/member/tools/:id", authenticate, requireRole("OWNER"), getOwnedToolHandler);
router.get(
  "/member/owner/overview",
  authenticate,
  requireRole("OWNER"),
  getOwnerOverviewHandler
);
router.get(
  "/member/owner/earnings",
  authenticate,
  requireRole("OWNER"),
  getOwnerEarningsHandler
);

router.get(
  "/member/delivery/jobs",
  authenticate,
  requireRole("DELIVERY_AGENT"),
  getMyDeliveryJobsHandler
);
router.patch(
  "/member/delivery/jobs/:id/status",
  authenticate,
  requireRole("DELIVERY_AGENT"),
  updateMyDeliveryJobStatusHandler
);

router.get("/member/kyc", authenticate, getMyKycHandler);
router.post("/member/kyc", authenticate, submitMyKycHandler);

export default router;
