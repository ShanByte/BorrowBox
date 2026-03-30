import { Router } from "express";

import {
  assignDeliveryAgentHandler,
  getAdminDeliveryJobs
} from "../controllers/admin.delivery.controller";
import { authenticate, requireRole } from "../middleware/auth";
import { asyncHandler } from "../utils/async-handler";

const router = Router();
const adminOnly = [authenticate, requireRole("ADMIN")] as const;

router.get("/admin/delivery/jobs", ...adminOnly, asyncHandler(getAdminDeliveryJobs));
router.patch(
  "/admin/delivery/jobs/:id/assign",
  ...adminOnly,
  asyncHandler(assignDeliveryAgentHandler)
);

export default router;
