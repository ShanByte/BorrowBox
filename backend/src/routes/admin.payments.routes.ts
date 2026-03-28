import { Router } from "express";

import { getAdminPayments } from "../controllers/admin.payments.controller";
import { authenticate, requireRole } from "../middleware/auth";
import { asyncHandler } from "../utils/async-handler";

const router = Router();

router.use(authenticate, requireRole("ADMIN"));

router.get("/admin/payments", asyncHandler(getAdminPayments));

export default router;
