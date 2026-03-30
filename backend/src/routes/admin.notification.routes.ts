import { Router } from "express";

import {
  getAdminNotifications,
  markAdminNotificationRead,
  markAllAdminNotificationsRead
} from "../controllers/admin.notification.controller";
import { authenticate, requireRole } from "../middleware/auth";
import { asyncHandler } from "../utils/async-handler";

const router = Router();
const adminOnly = [authenticate, requireRole("ADMIN")] as const;

router.get("/admin/notifications", ...adminOnly, asyncHandler(getAdminNotifications));
router.patch(
  "/admin/notifications/:id/read",
  ...adminOnly,
  asyncHandler(markAdminNotificationRead)
);
router.post(
  "/admin/notifications/read-all",
  ...adminOnly,
  asyncHandler(markAllAdminNotificationsRead)
);

export default router;
