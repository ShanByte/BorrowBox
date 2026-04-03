import { Router } from "express";

import {
  getMemberNotificationsHandler,
  markAllMemberNotificationsReadHandler,
  markMemberNotificationReadHandler
} from "../controllers/member.notification.controller";
import { authenticate, requireRole } from "../middleware/auth";
import { asyncHandler } from "../utils/async-handler";

const router = Router();
const memberOnly = [authenticate, requireRole("OWNER", "RENTER", "DELIVERY_AGENT")] as const;

router.get("/member/notifications", ...memberOnly, asyncHandler(getMemberNotificationsHandler));
router.patch(
  "/member/notifications/:id/read",
  ...memberOnly,
  asyncHandler(markMemberNotificationReadHandler)
);
router.post(
  "/member/notifications/read-all",
  ...memberOnly,
  asyncHandler(markAllMemberNotificationsReadHandler)
);

export default router;
