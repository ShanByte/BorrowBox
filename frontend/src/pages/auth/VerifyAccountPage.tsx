import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, Mail, ShieldCheck, Smartphone } from "lucide-react";
import toast from "react-hot-toast";

import {
  resendVerificationOtp,
  verifyRegistrationOtp
} from "../../services/auth.service";
import { usePageMeta } from "../../hooks/usePageMeta";
import {
  clearPendingRegistration,
  loadPendingRegistration,
  savePendingRegistration
} from "../../utils/pendingRegistration";
import { getRoleLabel } from "../../utils/memberUi";
import { normalizePhoneNumber } from "../../utils/phone";

const DEFAULT_OTP_TTL_SECONDS = 5 * 60;

function parseExpiryValue(value: string | null): number | null {
  if (!value) {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

function maskEmail(email: string): string {
  const [localPart, domain = ""] = email.split("@");

  if (!localPart) {
    return email;
  }

  const visibleLocal = localPart.length <= 2
    ? `${localPart[0] ?? ""}*`
    : `${localPart.slice(0, 2)}${"*".repeat(Math.max(localPart.length - 2, 1))}`;

  return `${visibleLocal}@${domain}`;
}

function maskPhone(phone: string): string {
  if (phone.length <= 4) {
    return phone;
  }

  return `${"*".repeat(Math.max(phone.length - 4, 1))}${phone.slice(-4)}`;
}

export function VerifyAccountPage() {
  usePageMeta({
    title: "Verify account",
    description: "Complete your BorrowBox OTP verification before signing in.",
    noIndex: true,
    path: "/verify-account"
  });

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const pendingRegistration = loadPendingRegistration();
  const fallbackEmail = pendingRegistration?.email ?? searchParams.get("email") ?? "";
  const fallbackPhone = pendingRegistration?.phone ?? searchParams.get("phone") ?? "";
  const availableRoles = useMemo(() => pendingRegistration?.roles ?? [], [pendingRegistration?.roles]);
  const initialOtpExpiresAt = useMemo(
    () => parseExpiryValue(searchParams.get("expiresAt")) ?? pendingRegistration?.otpExpiresAt ?? null,
    [pendingRegistration?.otpExpiresAt, searchParams]
  );
  const [phone, setPhone] = useState(fallbackPhone);
  const [otp, setOtp] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [delivery, setDelivery] = useState(pendingRegistration?.delivery);
  const [otpExpiresAt, setOtpExpiresAt] = useState<number | null>(initialOtpExpiresAt);
  const [secondsRemaining, setSecondsRemaining] = useState(() =>
    initialOtpExpiresAt
      ? Math.max(0, Math.ceil((initialOtpExpiresAt - Date.now()) / 1000))
      : 0
  );

  useEffect(() => {
    if (!initialOtpExpiresAt) {
      return;
    }

    setOtpExpiresAt(initialOtpExpiresAt);
  }, [initialOtpExpiresAt]);

  useEffect(() => {
    if (!otpExpiresAt) {
      setSecondsRemaining(0);
      return;
    }

    const updateRemaining = () => {
      setSecondsRemaining(Math.max(0, Math.ceil((otpExpiresAt - Date.now()) / 1000)));
    };

    updateRemaining();
    const intervalId = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(intervalId);
  }, [otpExpiresAt]);

  const canResend = secondsRemaining === 0;

  const handleVerify = async () => {
    if (!phone.trim() || otp.trim().length !== 6) {
      toast.error("Enter your registered phone number and 6-digit OTP.");
      return;
    }

    setIsVerifying(true);

    try {
      await verifyRegistrationOtp(normalizePhoneNumber(phone), otp.trim());
      clearPendingRegistration();
      toast.success("Account verified. You can sign in now.");

      const nextEmail = fallbackEmail
        ? `?email=${encodeURIComponent(fallbackEmail)}&verified=1`
        : "?verified=1";

      navigate(`/login${nextEmail}`, { replace: true });
    } catch (error: unknown) {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "OTP verification failed");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (!phone.trim()) {
      toast.error("Enter the phone number you used during registration.");
      return;
    }

    if (!canResend) {
      toast.error(`You can request a new OTP in ${formatCountdown(secondsRemaining)}.`);
      return;
    }

    setIsResending(true);

    try {
      const normalizedPhone = normalizePhoneNumber(phone);
      const response = await resendVerificationOtp(normalizedPhone);
      const nextExpiry = Date.now() + (response.otpTtlSeconds ?? DEFAULT_OTP_TTL_SECONDS) * 1000;
      const channels = [
        response.delivery.sms ? "SMS" : null,
        response.delivery.email ? "email" : null
      ].filter(Boolean);

      setOtp("");
      setOtpExpiresAt(nextExpiry);
      setDelivery(response.delivery);

      if (pendingRegistration) {
        savePendingRegistration({
          ...pendingRegistration,
          phone: normalizedPhone,
          otpExpiresAt: nextExpiry,
          delivery: response.delivery
        });
      }

      toast.success(
        channels.length > 0
          ? `Check your ${channels.join(" and ")} for the new 6-digit OTP.`
          : "A fresh verification OTP was sent."
      );
    } catch (error: unknown) {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not resend OTP");
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-12">
      <div className="mx-auto w-full max-w-xl rounded-3xl border border-gray-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-white">
            BB
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Registration Verification
            </p>
            <h1 className="text-2xl font-bold text-gray-900">Verify your BorrowBox account</h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-6 text-gray-600">
          Enter the 6-digit verification code we sent to your registered contact method. The code
          stays valid for 5 minutes, and every resend generates a fresh OTP.
        </p>

        {(fallbackEmail || fallbackPhone || availableRoles.length > 0) && (
          <div className="mt-6 space-y-4 rounded-3xl border border-blue-100 bg-blue-50/70 p-5">
            {availableRoles.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                  Roles on this account
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {availableRoles.map((role) => (
                    <span
                      key={role}
                      className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100"
                    >
                      {getRoleLabel(role)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {delivery && (
              <div className="rounded-2xl bg-white/80 p-4">
                <div className="flex items-center gap-2 text-primary">
                  <ShieldCheck className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-[0.18em]">
                    Delivery channels
                  </span>
                </div>
                <p className="mt-3 text-sm text-gray-700">
                  {delivery.sms && delivery.email
                    ? "We sent the OTP by SMS and email. Check your inbox and spam folder too."
                    : delivery.sms
                      ? "We sent the OTP by SMS."
                      : "We sent the OTP by email. Check your inbox and spam folder too."}
                </p>
              </div>
            )}

            {fallbackEmail && (
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/80 p-4 text-sm text-emerald-900">
                Check your email for the OTP at <span className="font-semibold">{maskEmail(fallbackEmail)}</span>.
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-white/80 p-4">
                <div className="flex items-center gap-2 text-primary">
                  <Smartphone className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-[0.18em]">
                    Phone
                  </span>
                </div>
                <p className="mt-3 text-sm font-medium text-gray-900">
                  {phone ? maskPhone(phone) : "Enter the phone used during registration"}
                </p>
              </div>

              {fallbackEmail && (
                <div className="rounded-2xl bg-white/80 p-4">
                  <div className="flex items-center gap-2 text-primary">
                    <Mail className="h-4 w-4" />
                    <span className="text-xs font-semibold uppercase tracking-[0.18em]">
                      Email
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-medium text-gray-900">
                    {maskEmail(fallbackEmail)}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="mt-8 space-y-5">
          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-gray-700">
              Registered phone number
            </label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="9876543210"
              className="mt-1 block w-full rounded-2xl border border-gray-300 px-4 py-3 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <p className="mt-2 text-sm text-gray-500">
              Enter the same mobile number used during registration. 10-digit Indian numbers are
              supported.
            </p>
          </div>

          <div>
            <label htmlFor="otp" className="block text-sm font-medium text-gray-700">
              Verification code
            </label>
            <input
              id="otp"
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              placeholder="123456"
              className="mt-1 block w-full rounded-2xl border border-gray-300 px-4 py-3 tracking-[0.35em] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <p className="mt-2 text-sm text-gray-500">
              {secondsRemaining > 0
                ? `This OTP expires in ${formatCountdown(secondsRemaining)}.`
                : "This OTP has expired. Request a new code below to continue."}
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => void handleVerify()}
            disabled={isVerifying}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isVerifying && <Loader2 className="h-4 w-4 animate-spin" />}
            Verify account
          </button>

          <button
            type="button"
            onClick={() => void handleResend()}
            disabled={isResending || !canResend}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isResending && <Loader2 className="h-4 w-4 animate-spin" />}
            {canResend ? "Resend code" : `Resend in ${formatCountdown(secondsRemaining)}`}
          </button>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 text-sm">
          <Link to="/register" className="font-medium text-primary hover:underline">
            Back to registration
          </Link>
          <Link to="/login" className="font-medium text-primary hover:underline">
            Already verified? Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
