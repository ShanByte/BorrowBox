import { Router } from "express";

import {
  approveToolHandler,
  createToolHandler,
  deleteToolHandler,
  getAdminTool,
  getTool,
  getToolAvailabilityHandler,
  listToolCategoriesHandler,
  listAdminTools,
  listTools,
  rejectToolHandler,
  updateToolHandler
} from "../controllers/tool.controller";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();

router.get("/tools", listTools);
router.get("/tool-categories", listToolCategoriesHandler);
router.get("/tools/:id", getTool);
router.get("/tools/:id/availability", getToolAvailabilityHandler);

router.post("/tools", authenticate, requireRole("OWNER"), createToolHandler);
router.patch("/tools/:id", authenticate, requireRole("OWNER", "ADMIN"), updateToolHandler);
router.delete("/tools/:id", authenticate, requireRole("OWNER", "ADMIN"), deleteToolHandler);

router.patch(
  "/admin/tools/:id/approve",
  authenticate,
  requireRole("ADMIN"),
  approveToolHandler
);
router.patch(
  "/admin/tools/:id/reject",
  authenticate,
  requireRole("ADMIN"),
  rejectToolHandler
);
router.get("/admin/tools", authenticate, requireRole("ADMIN"), listAdminTools);
router.get("/admin/tools/:id", authenticate, requireRole("ADMIN"), getAdminTool);

export default router;
