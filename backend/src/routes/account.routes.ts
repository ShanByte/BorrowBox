import { Router } from "express";

import {
  getMyOwnerBankDetailsHandler,
  getMyProfileHandler,
  upsertMyOwnerBankDetailsHandler,
  updateMyProfileHandler
} from "../controllers/account.controller";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();

router.get("/account/profile", authenticate, getMyProfileHandler);
router.patch("/account/profile", authenticate, updateMyProfileHandler);
router.get(
  "/account/owner-bank-details",
  authenticate,
  requireRole("OWNER"),
  getMyOwnerBankDetailsHandler
);
router.put(
  "/account/owner-bank-details",
  authenticate,
  requireRole("OWNER"),
  upsertMyOwnerBankDetailsHandler
);

export default router;
