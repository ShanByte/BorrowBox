import { Router } from "express";

import {
  approveKycHandler,
  freezeUserHandler,
  getAdminKycQueue,
  getAdminOwnerPayouts,
  getAdminUser,
  getAdminUsers,
  rejectKycHandler,
  unfreezeUserHandler
} from "../controllers/admin.user.controller";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();
const adminOnly = [authenticate, requireRole("ADMIN")] as const;

router.get("/admin/users", ...adminOnly, getAdminUsers);
router.get("/admin/users/:id", ...adminOnly, getAdminUser);
router.get("/admin/owner-payouts", ...adminOnly, getAdminOwnerPayouts);
router.get("/admin/kyc", ...adminOnly, getAdminKycQueue);
router.patch("/admin/kyc/:id/approve", ...adminOnly, approveKycHandler);
router.patch("/admin/kyc/:id/reject", ...adminOnly, rejectKycHandler);
router.post("/admin/users/:id/freeze", ...adminOnly, freezeUserHandler);
router.post("/admin/users/:id/unfreeze", ...adminOnly, unfreezeUserHandler);

export default router;
