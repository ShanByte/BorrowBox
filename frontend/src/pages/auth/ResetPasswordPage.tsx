import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { z } from "zod";

import { usePageMeta } from "../../hooks/usePageMeta";
import { forgotPassword, resetPassword } from "../../services/auth.service";

const DEFAULT_OTP_TTL_SECONDS = 5 * 60;
const PASSWORD_HINT =
  "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a digit.";
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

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

function createResetPasswordSchema(requireOtp: boolean) {
  return z
    .object({
      email: z.string().optional(),
      otp: z.string().optional(),
      newPassword: z.string().min(8, PASSWORD_HINT).regex(PASSWORD_REGEX, PASSWORD_HINT),
      confirmPassword: z.string()
    })
    .superRefine((values, ctx) => {
      if (values.newPassword !== values.confirmPassword) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["confirmPassword"],
          message: "Passwords do not match"
        });
      }

      if (!requireOtp) {
        return;
      }

      if (!values.email?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["email"],
          message: "Email is required"
        });
      } else if (!z.string().email().safeParse(values.email.trim()).success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["email"],
          message: "Invalid email address"
        });
      }

      if (!values.otp?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["otp"],
          message: "Enter the 6-digit OTP"
        });
      } else if (!/^\d{6}$/.test(values.otp.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["otp"],
          message: "Enter the 6-digit OTP"
        });
      }
    });
}

type ResetPasswordFormValues = z.infer<ReturnType<typeof createResetPasswordSchema>>;

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isSuccessful, setIsSuccessful] = useState(false);

  const token = searchParams.get("token") ?? "";
  const emailPrefill = searchParams.get("email") ?? "";
  const initialOtpExpiresAt = parseExpiryValue(searchParams.get("expiresAt"));
  const isOtpFlow = !token;
  usePageMeta({
    title: "Reset password",
    description: "Choose a new password for your BorrowBox account.",
    noIndex: true,
    path: "/reset-password"
  });

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors }
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(createResetPasswordSchema(isOtpFlow)),
    defaultValues: {
      email: emailPrefill,
      otp: "",
      newPassword: "",
      confirmPassword: ""
    }
  });
  const emailValue = watch("email");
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

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setIsSubmitting(true);
    try {
      if (token) {
        await resetPassword({
          token,
          newPassword: values.newPassword
        });
      } else {
        await resetPassword({
          email: values.email!.trim(),
          otp: values.otp!.trim(),
          newPassword: values.newPassword
        });
      }

      setIsSuccessful(true);
      toast.success("Password reset successful");
    } catch (error) {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not reset password");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!emailValue?.trim()) {
      toast.error("Enter your account email to resend the OTP.");
      return;
    }

    if (!canResend) {
      toast.error(`You can request a new OTP in ${formatCountdown(secondsRemaining)}.`);
      return;
    }

    setIsResending(true);
    try {
      const response = await forgotPassword(emailValue.trim());
      setOtpExpiresAt(Date.now() + (response.otpTtlSeconds ?? DEFAULT_OTP_TTL_SECONDS) * 1000);
      toast.success("If that email exists, a fresh reset OTP was sent.");
    } catch {
      setOtpExpiresAt(Date.now() + DEFAULT_OTP_TTL_SECONDS * 1000);
      toast.success("If that email exists, a fresh reset OTP was sent.");
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-lg border border-gray-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-lg font-bold text-white">
            BB
          </div>
          <span className="text-xl font-bold text-gray-900">BorrowBox</span>
        </div>

        <h1 className="text-2xl font-bold text-gray-900">Reset password</h1>
        <p className="mt-2 text-gray-600">
          {token
            ? "Choose a new password for your account."
            : "Enter the OTP from your email within 5 minutes, then choose a new password."}
        </p>

        {isSuccessful ? (
          <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            Your password has been updated. You can sign in with the new password now.
          </div>
        ) : null}

        {!isSuccessful && (
          <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
            {isOtpFlow && (
              <>
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    className={`mt-1 block w-full rounded-lg border px-4 py-2.5 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${
                      errors.email ? "border-red-500" : "border-gray-300"
                    }`}
                    {...register("email")}
                  />
                  {errors.email && (
                    <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="otp" className="block text-sm font-medium text-gray-700">
                    Email OTP
                  </label>
                  <input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className={`mt-1 block w-full rounded-lg border px-4 py-2.5 tracking-[0.25em] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${
                      errors.otp ? "border-red-500" : "border-gray-300"
                    }`}
                    {...register("otp")}
                  />
                  {errors.otp && (
                    <p className="mt-1 text-sm text-red-600">{errors.otp.message}</p>
                  )}
                  <p className="mt-2 text-sm text-gray-500">
                    {secondsRemaining > 0
                      ? `This OTP expires in ${formatCountdown(secondsRemaining)}.`
                      : "This OTP has expired. Request a new one to continue."}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleResend()}
                    disabled={isResending || !canResend}
                    className="mt-2 text-sm font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isResending ? "Resending..." : canResend ? "Resend OTP" : `Resend in ${formatCountdown(secondsRemaining)}`}
                  </button>
                </div>
              </>
            )}

            <div>
              <label htmlFor="newPassword" className="block text-sm font-medium text-gray-700">
                New password
              </label>
              <input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                className={`mt-1 block w-full rounded-lg border px-4 py-2.5 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${
                  errors.newPassword ? "border-red-500" : "border-gray-300"
                }`}
                {...register("newPassword")}
              />
              {errors.newPassword ? (
                <p className="mt-1 text-sm text-red-600">{errors.newPassword.message}</p>
              ) : (
                <p className="mt-1 text-sm text-gray-500">{PASSWORD_HINT}</p>
              )}
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700">
                Confirm password
              </label>
              <input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                className={`mt-1 block w-full rounded-lg border px-4 py-2.5 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${
                  errors.confirmPassword ? "border-red-500" : "border-gray-300"
                }`}
                {...register("confirmPassword")}
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-sm text-red-600">{errors.confirmPassword.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center rounded-lg bg-primary px-4 py-2.5 font-medium text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Updating...
                </span>
              ) : (
                "Reset password"
              )}
            </button>
          </form>
        )}

        <Link to="/login" className="mt-6 block text-center text-sm text-gray-600 hover:text-primary">
          Back to login
        </Link>
      </div>
    </div>
  );
}
