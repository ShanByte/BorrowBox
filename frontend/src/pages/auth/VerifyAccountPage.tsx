import { useMemo, useState } from "react";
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
  loadPendingRegistration
} from "../../utils/pendingRegistration";
import { getRoleLabel } from "../../utils/memberUi";
import { normalizePhoneNumber } from "../../utils/phone";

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
  const [phone, setPhone] = useState(fallbackPhone);
  const [otp, setOtp] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);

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

    setIsResending(true);

    try {
      const response = await resendVerificationOtp(normalizePhoneNumber(phone));
      const channels = [
        response.delivery.sms ? "SMS" : null,
        response.delivery.email ? "email" : null
      ].filter(Boolean);

      toast.success(
        channels.length > 0
          ? `Verification code sent again by ${channels.join(" and ")}.`
          : "Verification code sent again."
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
          Enter the 6-digit verification code we sent to your registered contact methods if your
          account is awaiting phone verification. Verification is currently optional in some
          environments and can be completed later when enabled.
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

            {pendingRegistration?.delivery && (
              <div className="rounded-2xl bg-white/80 p-4">
                <div className="flex items-center gap-2 text-primary">
                  <ShieldCheck className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-[0.18em]">
                    Delivery channels
                  </span>
                </div>
                <p className="mt-3 text-sm text-gray-700">
                  {pendingRegistration.delivery.sms && pendingRegistration.delivery.email
                    ? "We sent the OTP by SMS and email."
                    : pendingRegistration.delivery.sms
                      ? "We sent the OTP by SMS."
                      : "We sent the OTP by email."}
                </p>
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
              Didn&apos;t receive it? You can resend the verification code below with the same
              phone number.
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
            disabled={isResending}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isResending && <Loader2 className="h-4 w-4 animate-spin" />}
            Resend code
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
