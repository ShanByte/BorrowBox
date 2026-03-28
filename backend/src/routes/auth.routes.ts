import { Router } from "express";

import { loginLimiter, otpLimiter } from "../middleware/rateLimit";
import { authenticate } from "../middleware/auth";
import { asyncHandler } from "../utils/async-handler";
import {
  disableTotp,
  getTotpStatus,
  register,
  login,
  refresh,
  logout,
  me,
  sendOtp,
  setupTotp,
  verifyTotpSetup,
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
router.post("/auth/otp/send", otpLimiter, asyncHandler(sendOtp));
router.post("/auth/otp/verify", otpLimiter, asyncHandler(verifyOtpHandler));
router.post("/auth/forgot-password", loginLimiter, asyncHandler(forgotPassword));
router.post("/auth/reset-password", asyncHandler(resetPassword));
router.get("/auth/totp", authenticate, asyncHandler(getTotpStatus));
router.post("/auth/totp/setup", authenticate, asyncHandler(setupTotp));
router.post("/auth/totp/verify", authenticate, asyncHandler(verifyTotpSetup));
router.delete("/auth/totp", authenticate, asyncHandler(disableTotp));

export default router;
