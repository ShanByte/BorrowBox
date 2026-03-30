import { Router } from "express";

import { getAdminPayments } from "../controllers/admin.payments.controller";
import { authenticate, requireRole } from "../middleware/auth";
import { asyncHandler } from "../utils/async-handler";

const router = Router();
const adminOnly = [authenticate, requireRole("ADMIN")] as const;

router.get("/admin/payments", ...adminOnly, asyncHandler(getAdminPayments));

export default router;
