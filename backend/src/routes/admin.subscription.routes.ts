import { Router } from "express";

import {
  extendSubscriptionHandler,
  getAdminSubscriptions,
  revokeSubscriptionHandler,
  toggleSubscriptionAutoRenewHandler
} from "../controllers/admin.subscription.controller";
import { authenticate, requireRole } from "../middleware/auth";
import { asyncHandler } from "../utils/async-handler";

const router = Router();
const adminOnly = [authenticate, requireRole("ADMIN")] as const;

router.get("/admin/subscriptions", ...adminOnly, asyncHandler(getAdminSubscriptions));
router.patch(
  "/admin/subscriptions/:id/auto-renew",
  ...adminOnly,
  asyncHandler(toggleSubscriptionAutoRenewHandler)
);
router.post(
  "/admin/subscriptions/:id/revoke",
  ...adminOnly,
  asyncHandler(revokeSubscriptionHandler)
);
router.post(
  "/admin/subscriptions/:id/extend",
  ...adminOnly,
  asyncHandler(extendSubscriptionHandler)
);

export default router;
