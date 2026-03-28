import { Router } from "express";

import { getAdminOrders } from "../controllers/admin.orders.controller";
import { authenticate, requireRole } from "../middleware/auth";
import { asyncHandler } from "../utils/async-handler";

const router = Router();

router.use(authenticate, requireRole("ADMIN"));

router.get("/admin/orders", asyncHandler(getAdminOrders));

export default router;
