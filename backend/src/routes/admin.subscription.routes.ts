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

router.use(authenticate, requireRole("ADMIN"));

router.get("/admin/subscriptions", asyncHandler(getAdminSubscriptions));
router.patch(
  "/admin/subscriptions/:id/auto-renew",
  asyncHandler(toggleSubscriptionAutoRenewHandler)
);
router.post("/admin/subscriptions/:id/revoke", asyncHandler(revokeSubscriptionHandler));
router.post("/admin/subscriptions/:id/extend", asyncHandler(extendSubscriptionHandler));

export default router;
