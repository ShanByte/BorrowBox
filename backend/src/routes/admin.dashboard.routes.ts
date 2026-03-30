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
const adminOnly = [authenticate, requireRole("ADMIN")] as const;

router.get("/admin/dashboard/metrics", ...adminOnly, asyncHandler(getMetrics));
router.get("/admin/dashboard/rentals", ...adminOnly, asyncHandler(getDailyRentals));
router.get("/admin/dashboard/revenue", ...adminOnly, asyncHandler(getWeeklyRevenue));
router.get(
  "/admin/dashboard/subscription-split",
  ...adminOnly,
  asyncHandler(getSubscriptionSplit)
);

export default router;
