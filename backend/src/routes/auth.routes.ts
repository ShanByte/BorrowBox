import { Router } from "express";

import { loginLimiter, otpLimiter } from "../middleware/rateLimit";
import { authenticate } from "../middleware/auth";
import { asyncHandler } from "../utils/async-handler";
import {
  addRole,
  changePassword,
  register,
  login,
  refresh,
  logout,
  me,
  sendOtp,
  verifyOtpHandler,
  forgotPassword,
  resetPassword
} from "../controllers/auth.controller";

const router = Router();

router.get("/auth/me", authenticate, asyncHandler(me));
router.post("/auth/register", loginLimiter, asyncHandler(register));
router.post("/auth/login", loginLimiter, asyncHandler(login));
router.post("/auth/refresh", asyncHandler(refresh));
router.post("/auth/logout", asyncHandler(logout));
router.post("/auth/add-role", authenticate, asyncHandler(addRole));
router.post("/auth/change-password", authenticate, asyncHandler(changePassword));
router.post("/auth/otp/send", otpLimiter, asyncHandler(sendOtp));
router.post("/auth/otp/verify", otpLimiter, asyncHandler(verifyOtpHandler));
router.post("/auth/forgot-password", loginLimiter, asyncHandler(forgotPassword));
router.post("/auth/reset-password", loginLimiter, asyncHandler(resetPassword));

export default router;
