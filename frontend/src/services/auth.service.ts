import api from "./api";
import type { BorrowBoxRole } from "../utils/authNavigation";
import { normalizePhoneNumber } from "../utils/phone";

const AUTH_REQUEST_TIMEOUT_MS = 15000;

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  roles: BorrowBoxRole[];
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
}

export interface RegisterData {
  name: string;
  email: string;
  phone: string;
  password: string;
  roles: BorrowBoxRole[];
}

export async function login(email: string, password: string): Promise<{ user: AuthUser }> {
  const { data } = await api.post<{ user: AuthUser }>("/api/auth/login", {
    email,
    password
  });
  return data;
}

export interface OtpDeliveryResponse {
  message: string;
  verificationRequired?: boolean;
  otpTtlSeconds?: number;
  delivery: {
    sms: boolean;
    email: boolean;
  };
  user?: AuthUser;
}

export async function register(registerData: RegisterData): Promise<OtpDeliveryResponse> {
  const { data } = await api.post<OtpDeliveryResponse>("/api/auth/register", {
    ...registerData,
    phone: normalizePhoneNumber(registerData.phone)
  }, {
    timeout: AUTH_REQUEST_TIMEOUT_MS
  });
  return data;
}

export async function resendVerificationOtp(phone: string): Promise<OtpDeliveryResponse> {
  const { data } = await api.post<OtpDeliveryResponse>("/api/auth/otp/send", {
    phone: normalizePhoneNumber(phone),
    purpose: "VERIFY_PHONE"
  }, {
    timeout: AUTH_REQUEST_TIMEOUT_MS
  });
  return data;
}

export async function verifyRegistrationOtp(
  phone: string,
  otp: string
): Promise<{ message: string }> {
  const { data } = await api.post<{ message: string }>("/api/auth/otp/verify", {
    phone: normalizePhoneNumber(phone),
    otp,
    purpose: "VERIFY_PHONE"
  }, {
    timeout: AUTH_REQUEST_TIMEOUT_MS
  });
  return data;
}

export async function logout(): Promise<void> {
  await api.post("/api/auth/logout");
}

export async function forgotPassword(email: string): Promise<{ message: string; otpTtlSeconds?: number }> {
  const { data } = await api.post<{ message: string; otpTtlSeconds?: number }>("/api/auth/forgot-password", {
    email
  }, {
    timeout: AUTH_REQUEST_TIMEOUT_MS
  });
  return data;
}

export type ResetPasswordPayload =
  | {
      token: string;
      newPassword: string;
    }
  | {
      email: string;
      otp: string;
      newPassword: string;
    };

export async function resetPassword(payload: ResetPasswordPayload): Promise<{ message: string }> {
  const { data } = await api.post<{ message: string }>("/api/auth/reset-password", payload, {
    timeout: AUTH_REQUEST_TIMEOUT_MS
  });
  return data;
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const { data } = await api.post<{ message: string; user: AuthUser }>("/api/auth/change-password", {
    currentPassword,
    newPassword
  });
  return data;
}

export async function addRole(role: Exclude<BorrowBoxRole, "ADMIN">) {
  const { data } = await api.post<{ message: string; user: AuthUser }>("/api/auth/add-role", {
    role
  });
  return data;
}

export async function refreshToken(): Promise<void> {
  await api.post("/api/auth/refresh");
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const { data } = await api.get<{ user: AuthUser }>("/api/auth/me");
    return data.user;
  } catch {
    try {
      await api.post("/api/auth/refresh");
      const { data } = await api.get<{ user: AuthUser }>("/api/auth/me");
      return data.user;
    } catch {
      return null;
    }
  }
}
