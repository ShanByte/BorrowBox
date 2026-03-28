import { Router } from "express";

import {
  approveKycHandler,
  freezeUserHandler,
  getAdminUser,
  getAdminUsers,
  rejectKycHandler,
  unfreezeUserHandler
} from "../controllers/admin.user.controller";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();

router.use(authenticate, requireRole("ADMIN"));

router.get("/admin/users", getAdminUsers);
router.get("/admin/users/:id", getAdminUser);
router.patch("/admin/kyc/:id/approve", approveKycHandler);
router.patch("/admin/kyc/:id/reject", rejectKycHandler);
router.post("/admin/users/:id/freeze", freezeUserHandler);
router.post("/admin/users/:id/unfreeze", unfreezeUserHandler);

export default router;
