import { Router } from "express";

import {
  addAdminHandler,
  getAdminSettings,
  getAuditLogsHandler,
  revokeAdminHandler,
  updateAdminSettings
} from "../controllers/admin.settings.controller";
import { authenticate, requireRole } from "../middleware/auth";
import { asyncHandler } from "../utils/async-handler";

const router = Router();

router.use(authenticate, requireRole("ADMIN"));

router.get("/admin/settings", asyncHandler(getAdminSettings));
router.patch("/admin/settings", asyncHandler(updateAdminSettings));
router.get("/admin/audit-logs", asyncHandler(getAuditLogsHandler));
router.post("/admin/admins", asyncHandler(addAdminHandler));
router.delete("/admin/admins/:id", asyncHandler(revokeAdminHandler));

export default router;
