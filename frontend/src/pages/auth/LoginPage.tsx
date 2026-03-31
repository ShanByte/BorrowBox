import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import toast from "react-hot-toast";

import { usePageMeta } from "../../hooks/usePageMeta";
import { useAuthStore } from "../../store/authStore";
import { login } from "../../services/auth.service";
import {
  getAvailableWorkspaceRoles,
  getPostLoginPath
} from "../../utils/authNavigation";
import { loadPendingRegistration } from "../../utils/pendingRegistration";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  totpCode: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || /^\d{6}$/.test(value), {
      message: "Two-factor code must be 6 digits"
    })
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  usePageMeta({
    title: "Sign in",
    description:
      "Sign in to your BorrowBox admin, owner, renter, or delivery workspace.",
    noIndex: true,
    path: "/login"
  });

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [searchParams] = useSearchParams();
  const reason = searchParams.get("reason");
  const verified = searchParams.get("verified");
  const emailPrefill = searchParams.get("email") ?? "";
  const navigate = useNavigate();
  const { setUser, setLoading } = useAuthStore();

  const {
    register: registerField,
    handleSubmit,
    formState: { errors }
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: emailPrefill
    }
  });

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true);
    try {
      const { user } = await login(data.email, data.password, data.totpCode?.trim() || undefined);
      setUser(user);
      setLoading(false);

      if (getAvailableWorkspaceRoles(user).length > 1) {
        toast.success("Signed in. You can switch workspaces from your account menu.");
      }

      navigate(getPostLoginPath(user), { replace: true });
    } catch (err: unknown) {
      setIsLoading(false);
      const axiosErr = err as {
        response?: {
          status: number;
          data?: {
            message?: string;
            verificationRequired?: boolean;
            email?: string;
            phone?: string;
          };
        };
      };
      const status = axiosErr.response?.status;
      const message = axiosErr.response?.data?.message;
      const pendingRegistration = loadPendingRegistration();
      if (status === 401) {
        if (message === "Two-factor code required" || message === "Invalid two-factor code") {
          toast.error(message);
        } else if (
          pendingRegistration &&
          pendingRegistration.email.toLowerCase() === data.email.trim().toLowerCase()
        ) {
          const query = new URLSearchParams({
            email: pendingRegistration.email,
            phone: pendingRegistration.phone
          });
          toast.error("Verify your account first, then try signing in again.");
          navigate(`/verify-account?${query.toString()}`, { replace: true });
        } else {
          toast.error("Invalid credentials");
        }
      } else if (status === 403) {
        if (
          axiosErr.response?.data?.verificationRequired ||
          message === "Verify your account with the OTP code before signing in."
        ) {
          const email = axiosErr.response?.data?.email ?? pendingRegistration?.email ?? data.email;
          const phone = axiosErr.response?.data?.phone ?? pendingRegistration?.phone ?? "";
          const query = new URLSearchParams();

          if (email) {
            query.set("email", email);
          }

          if (phone) {
            query.set("phone", phone);
          }

          navigate(`/verify-account${query.size > 0 ? `?${query.toString()}` : ""}`, {
            replace: true
          });
        }

        toast.error(message || "You cannot sign in right now");
      } else {
        toast.error(message || "Something went wrong");
      }
    }
  };

  return (
    <div className="flex min-h-screen">
      <div className="hidden w-1/2 bg-primary lg:block">
        <div className="flex h-full flex-col justify-center px-12">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-white/20 text-2xl font-bold text-white">
              BB
            </div>
            <span className="text-2xl font-bold text-white">BorrowBox</span>
          </div>
          <p className="mt-8 max-w-sm text-lg text-white/90">
            Peer-to-peer tool rental. Rent what you need, when you need it.
          </p>
        </div>
      </div>

      <div className="flex w-full flex-col justify-center bg-white px-8 py-12 lg:w-1/2">
        <div className="mx-auto w-full max-w-md">
          {reason === "timeout" && (
            <div
              className="mb-6 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"
              role="alert"
            >
              Your session has expired due to inactivity. Please sign in again.
            </div>
          )}

          {verified === "1" && (
            <div
              className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
              role="alert"
            >
              Account verification completed. You can sign in now.
            </div>
          )}

          <div className="lg:hidden mb-8">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-lg font-bold text-white">
                BB
              </div>
              <span className="text-xl font-bold text-gray-900">BorrowBox</span>
            </div>
          </div>

          <h1 className="text-2xl font-bold text-gray-900">Sign in</h1>
          <p className="mt-2 text-gray-600">
            Access your BorrowBox admin, owner, renter, or delivery workspace with one account.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {["Renter", "Owner", "Delivery Agent", "Admin"].map((label) => (
              <span
                key={label}
                className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-primary"
              >
                {label}
              </span>
            ))}
          </div>

          <form className="mt-8 space-y-6" onSubmit={handleSubmit(onSubmit)}>
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-gray-700"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                className={`mt-1 block w-full rounded-lg border px-4 py-2.5 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${
                  errors.email ? "border-red-500" : "border-gray-300"
                }`}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "email-error" : undefined}
                {...registerField("email")}
              />
              {errors.email && (
                <p id="email-error" className="mt-1 text-sm text-red-600">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-700"
              >
                Password
              </label>
              <div className="relative mt-1">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  className={`block w-full rounded-lg border px-4 py-2.5 pr-12 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${
                    errors.password ? "border-red-500" : "border-gray-300"
                  }`}
                  aria-invalid={!!errors.password}
                  aria-describedby={errors.password ? "password-error" : undefined}
                  {...registerField("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  tabIndex={-1}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p id="password-error" className="mt-1 text-sm text-red-600">
                  {errors.password.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="totpCode"
                className="block text-sm font-medium text-gray-700"
              >
                Two-factor code
              </label>
              <input
                id="totpCode"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="Required only if 2FA is enabled"
                className={`mt-1 block w-full rounded-lg border px-4 py-2.5 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${
                  errors.totpCode ? "border-red-500" : "border-gray-300"
                }`}
                aria-invalid={!!errors.totpCode}
                aria-describedby={errors.totpCode ? "totp-error" : undefined}
                {...registerField("totpCode")}
              />
              {errors.totpCode && (
                <p id="totp-error" className="mt-1 text-sm text-red-600">
                  {errors.totpCode.message}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between">
              <Link
                to="/forgot-password"
                className="text-sm font-medium text-primary hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            <p className="text-center text-sm text-gray-600">
              Don&apos;t have an account yet?{" "}
              <Link to="/register" className="font-medium text-primary hover:underline">
                Choose your roles and sign up
              </Link>
            </p>

            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full items-center justify-center rounded-lg bg-primary px-4 py-2.5 font-medium text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Signing in...
                </span>
              ) : (
                "Sign in"
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
