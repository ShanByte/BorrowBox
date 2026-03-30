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
const adminOnly = [authenticate, requireRole("ADMIN")] as const;

router.get("/admin/settings", ...adminOnly, asyncHandler(getAdminSettings));
router.patch("/admin/settings", ...adminOnly, asyncHandler(updateAdminSettings));
router.get("/admin/audit-logs", ...adminOnly, asyncHandler(getAuditLogsHandler));
router.post("/admin/admins", ...adminOnly, asyncHandler(addAdminHandler));
router.delete("/admin/admins/:id", ...adminOnly, asyncHandler(revokeAdminHandler));

export default router;
