import { Router } from "express";

import {
  acceptDeliveryJobHandler,
  getAvailableDeliveryJobsHandler,
  getDeliveryEarningsHandler,
  getDeliveryHistoryHandler,
  getDeliveryJobDetailHandler,
  getDeliveryOverviewHandler,
  getDeliveryProfileHandler,
  getMyDeliveryJobsHandler,
  getOwnerEarningsHandler,
  getOwnerOverviewHandler,
  getMyKycHandler,
  getOwnedToolHandler,
  getToolImageSuggestionHandler,
  listOwnedToolsHandler,
  submitMyKycHandler,
  updateDeliveryProfileHandler,
  updateMyDeliveryJobStatusHandler
} from "../controllers/member.controller";
import {
  uploadKycImageHandler,
  uploadToolImageHandler,
  uploadToolVideoHandler
} from "../controllers/upload.controller";
import { authenticate, requireRole } from "../middleware/auth";
import { uploadKycImage, uploadToolImage, uploadToolVideo } from "../utils/uploads";

const router = Router();

router.get("/member/tools", authenticate, requireRole("OWNER"), listOwnedToolsHandler);
router.get("/member/tools/:id", authenticate, requireRole("OWNER"), getOwnedToolHandler);
router.get(
  "/member/tool-image-suggestion",
  authenticate,
  requireRole("OWNER"),
  getToolImageSuggestionHandler
);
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
  "/member/delivery/overview",
  authenticate,
  requireRole("DELIVERY_AGENT"),
  getDeliveryOverviewHandler
);
router.get(
  "/member/delivery/jobs/available",
  authenticate,
  requireRole("DELIVERY_AGENT"),
  getAvailableDeliveryJobsHandler
);
router.get(
  "/member/delivery/jobs",
  authenticate,
  requireRole("DELIVERY_AGENT"),
  getMyDeliveryJobsHandler
);
router.get(
  "/member/delivery/jobs/:id",
  authenticate,
  requireRole("DELIVERY_AGENT"),
  getDeliveryJobDetailHandler
);
router.post(
  "/member/delivery/jobs/:id/accept",
  authenticate,
  requireRole("DELIVERY_AGENT"),
  acceptDeliveryJobHandler
);
router.patch(
  "/member/delivery/jobs/:id/status",
  authenticate,
  requireRole("DELIVERY_AGENT"),
  updateMyDeliveryJobStatusHandler
);
router.get(
  "/member/delivery/history",
  authenticate,
  requireRole("DELIVERY_AGENT"),
  getDeliveryHistoryHandler
);
router.get(
  "/member/delivery/earnings",
  authenticate,
  requireRole("DELIVERY_AGENT"),
  getDeliveryEarningsHandler
);
router.get(
  "/member/delivery/profile",
  authenticate,
  requireRole("DELIVERY_AGENT"),
  getDeliveryProfileHandler
);
router.patch(
  "/member/delivery/profile",
  authenticate,
  requireRole("DELIVERY_AGENT"),
  updateDeliveryProfileHandler
);

router.get("/member/kyc", authenticate, getMyKycHandler);
router.post("/member/kyc/upload", authenticate, uploadKycImage, uploadKycImageHandler);
router.post("/member/kyc", authenticate, submitMyKycHandler);
router.post(
  "/member/tool-images/upload",
  authenticate,
  requireRole("OWNER"),
  uploadToolImage,
  uploadToolImageHandler
);
router.post(
  "/member/tool-videos/upload",
  authenticate,
  requireRole("OWNER"),
  uploadToolVideo,
  uploadToolVideoHandler
);

export default router;
