import { Router } from "express";

import { getAdminOrders } from "../controllers/admin.orders.controller";
import { authenticate, requireRole } from "../middleware/auth";
import { asyncHandler } from "../utils/async-handler";

const router = Router();
const adminOnly = [authenticate, requireRole("ADMIN")] as const;

router.get("/admin/orders", ...adminOnly, asyncHandler(getAdminOrders));

export default router;
