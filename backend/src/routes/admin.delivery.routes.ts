import { Router } from "express";

import {
  assignDeliveryAgentHandler,
  getAdminDeliveryJobs
} from "../controllers/admin.delivery.controller";
import { authenticate, requireRole } from "../middleware/auth";
import { asyncHandler } from "../utils/async-handler";

const router = Router();

router.use(authenticate, requireRole("ADMIN"));

router.get("/admin/delivery/jobs", asyncHandler(getAdminDeliveryJobs));
router.patch("/admin/delivery/jobs/:id/assign", asyncHandler(assignDeliveryAgentHandler));

export default router;
