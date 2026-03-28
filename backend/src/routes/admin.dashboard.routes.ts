import { Router } from "express";

import { authenticate, requireRole } from "../middleware/auth";
import { asyncHandler } from "../utils/async-handler";
import {
  getDailyRentals,
  getMetrics,
  getSubscriptionSplit,
  getWeeklyRevenue
} from "../controllers/admin.dashboard.controller";

const router = Router();

router.use(authenticate, requireRole("ADMIN"));

router.get("/admin/dashboard/metrics", asyncHandler(getMetrics));
router.get("/admin/dashboard/rentals", asyncHandler(getDailyRentals));
router.get("/admin/dashboard/revenue", asyncHandler(getWeeklyRevenue));
router.get("/admin/dashboard/subscription-split", asyncHandler(getSubscriptionSplit));

export default router;
