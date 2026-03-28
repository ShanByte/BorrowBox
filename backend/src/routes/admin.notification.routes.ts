import { Router } from "express";

import {
  getAdminNotifications,
  markAdminNotificationRead,
  markAllAdminNotificationsRead
} from "../controllers/admin.notification.controller";
import { authenticate, requireRole } from "../middleware/auth";
import { asyncHandler } from "../utils/async-handler";

const router = Router();

router.use(authenticate, requireRole("ADMIN"));

router.get("/admin/notifications", asyncHandler(getAdminNotifications));
router.patch("/admin/notifications/:id/read", asyncHandler(markAdminNotificationRead));
router.post("/admin/notifications/read-all", asyncHandler(markAllAdminNotificationsRead));

export default router;
