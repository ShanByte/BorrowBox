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
import {
  createOrderChatMessageHandler,
  fileOrderDisputeHandler,
  getOrderDisputeHandler,
  getOwnerReviewStatusHandler,
  listOrderChatMessagesHandler,
  submitOwnerReviewHandler
} from "../controllers/order-engagement.controller";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();

router.post("/orders/preview", authenticate, requireRole("RENTER"), previewOrderHandler);
router.post("/orders", authenticate, requireRole("RENTER"), createOrderHandler);
router.get("/orders", authenticate, listOrdersHandler);
router.get("/orders/:id", authenticate, getOrderHandler);
router.get("/orders/:id/chat", authenticate, listOrderChatMessagesHandler);
router.post("/orders/:id/chat", authenticate, createOrderChatMessageHandler);
router.get("/orders/:id/dispute", authenticate, getOrderDisputeHandler);
router.post("/orders/:id/dispute", authenticate, fileOrderDisputeHandler);
router.get("/orders/:id/owner-review", authenticate, requireRole("OWNER"), getOwnerReviewStatusHandler);
router.post("/orders/:id/owner-review", authenticate, requireRole("OWNER"), submitOwnerReviewHandler);
router.patch("/orders/:id/confirm", authenticate, requireRole("OWNER"), confirmOrderHandler);
router.patch("/orders/:id/cancel", authenticate, cancelOrderHandler);

router.patch(
  "/admin/orders/:id/dispute-resolve",
  authenticate,
  requireRole("ADMIN"),
  resolveOrderDisputeHandler
);

export default router;
