import { Router } from "express";

import {
  cancelOrderHandler,
  confirmOrderHandler,
  createOrderHandler,
  getOrderHandler,
  listOrdersHandler,
  previewOrderHandler,
  resolveOrderDisputeHandler
} from "../controllers/order.controller";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();

router.post("/orders/preview", authenticate, requireRole("RENTER"), previewOrderHandler);
router.post("/orders", authenticate, requireRole("RENTER"), createOrderHandler);
router.get("/orders", authenticate, listOrdersHandler);
router.get("/orders/:id", authenticate, getOrderHandler);
router.patch("/orders/:id/confirm", authenticate, requireRole("OWNER"), confirmOrderHandler);
router.patch("/orders/:id/cancel", authenticate, cancelOrderHandler);

router.patch(
  "/admin/orders/:id/dispute-resolve",
  authenticate,
  requireRole("ADMIN"),
  resolveOrderDisputeHandler
);

export default router;
