import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Wallet
} from "lucide-react";
import toast from "react-hot-toast";

import { usePageMeta } from "../../hooks/usePageMeta";
import { useAuthStore } from "../../store/authStore";
import { login } from "../../services/auth.service";
import {
  getAvailableWorkspaceRoles,
  getPostLoginPath,
  getWorkspaceHomePath
} from "../../utils/authNavigation";
import { loadPendingRegistration } from "../../utils/pendingRegistration";
import { Logo } from "../../components/Logo";
import { cn } from "../../utils/adminUi";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters")
});

type LoginForm = z.infer<typeof loginSchema>;

const quickHighlights = [
  {
    icon: ShieldCheck,
    title: "Secure workspaces",
    description: "Move between renter, owner, delivery, and admin experiences with one account."
  },
  {
    icon: Wallet,
    title: "Real operating views",
    description: "Track bookings, listings, handoffs, payouts, and account readiness in one place."
  },
  {
    icon: Sparkles,
    title: "Built for desktop and mobile",
    description: "A wider shell, stronger hierarchy, and faster actions across screens."
  }
] as const;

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
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [twoFactorError, setTwoFactorError] = useState("");
  const [searchParams] = useSearchParams();
  const reason = searchParams.get("reason");
  const verified = searchParams.get("verified");
  const emailPrefill = searchParams.get("email") ?? "";
  const navigate = useNavigate();
  const { setUser, setLoading, user, activeRole } = useAuthStore();
  const brandPath = useMemo(
    () => (user ? getWorkspaceHomePath(user, activeRole) : "/"),
    [activeRole, user]
  );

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
    setTwoFactorError("");

    if (requiresTwoFactor) {
      const trimmedCode = twoFactorCode.trim();

      if (!/^\d{6}$/.test(trimmedCode)) {
        setTwoFactorError("Enter the 6-digit security code to continue.");
        setIsLoading(false);
        return;
      }
    }

    try {
      const { user } = await login(
        data.email,
        data.password,
        requiresTwoFactor ? twoFactorCode.trim() : undefined
      );
      setUser(user);
      setLoading(false);

      if (getAvailableWorkspaceRoles(user).length > 1) {
        toast.success("Signed in. You can switch workspaces from your account menu.");
      }

      navigate(getPostLoginPath(user), { replace: true });
    } catch (err: unknown) {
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
          setRequiresTwoFactor(true);
          setTwoFactorError(
            message === "Invalid two-factor code"
              ? "That security code is not correct. Please try again."
              : "Enter your 6-digit security code to continue."
          );
          toast.error("Extra verification is required to complete this sign-in.");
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
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,#dbeafe_0%,#f8fafc_34%,#eff6ff_64%,#f8fafc_100%)] text-slate-950">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-10%] top-[-12%] h-72 w-72 rounded-full bg-blue-300/25 blur-3xl sm:h-96 sm:w-96" />
        <div className="absolute bottom-[-12%] right-[-6%] h-80 w-80 rounded-full bg-emerald-200/25 blur-3xl sm:h-[30rem] sm:w-[30rem]" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-200 to-transparent" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-[1520px] flex-col px-4 pb-8 pt-6 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <Link
            to={brandPath}
            className="inline-flex items-center gap-3 rounded-full border border-white/70 bg-white/80 px-3 py-2 shadow-sm backdrop-blur transition hover:border-blue-200 hover:bg-white"
          >
            <Logo compact />
            <span className="text-sm font-semibold text-slate-700">Open BorrowBox</span>
          </Link>

          <Link
            to="/register"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/80 px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm backdrop-blur transition hover:border-primary hover:text-primary"
          >
            Create account
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid flex-1 items-center gap-8 py-8 xl:grid-cols-[minmax(0,1.08fr)_minmax(420px,560px)]">
          <section className="relative overflow-hidden rounded-[36px] border border-slate-200/70 bg-[linear-gradient(135deg,#0f172a_0%,#1d4ed8_52%,#0f766e_100%)] px-6 py-8 text-white shadow-[0_30px_80px_rgba(37,99,235,0.18)] sm:px-8 sm:py-10 lg:min-h-[720px] lg:px-10 lg:py-12">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.16),transparent_35%),radial-gradient(circle_at_bottom_left,rgba(255,255,255,0.10),transparent_32%)]" />
            <div className="absolute right-6 top-8 hidden rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.28em] text-blue-100/90 lg:inline-flex">
              Borrow better
            </div>

            <div className="relative">
              <Logo className="[&_p]:text-white [&_p:last-child]:text-white/60" />

              <div className="mt-12 max-w-2xl">
                <p className="text-sm font-semibold uppercase tracking-[0.32em] text-blue-100/80">
                  One platform, multiple workspaces
                </p>
                <h1 className="mt-5 text-4xl font-black leading-tight sm:text-5xl xl:text-6xl">
                  Sign in to the BorrowBox workspace that keeps your rentals moving.
                </h1>
                <p className="mt-6 max-w-xl text-base leading-8 text-blue-50/85 sm:text-lg">
                  Handle discovery, listings, requests, payments, and delivery operations from a
                  cleaner workspace designed to feel stronger on laptops and still stay sharp on
                  mobile.
                </p>
              </div>

              <div className="mt-10 grid gap-4 lg:grid-cols-3">
                {quickHighlights.map((item) => {
                  const Icon = item.icon;

                  return (
                    <div
                      key={item.title}
                      className="rounded-[28px] border border-white/12 bg-white/10 p-5 backdrop-blur-sm"
                    >
                      <div className="inline-flex rounded-2xl bg-white/12 p-3 text-blue-100">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h2 className="mt-4 text-lg font-semibold text-white">{item.title}</h2>
                      <p className="mt-3 text-sm leading-7 text-white/72">{item.description}</p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-10 grid gap-4 rounded-[28px] border border-white/10 bg-slate-950/20 p-5 sm:grid-cols-3">
                {[
                  { value: "Renter", detail: "Book tools and manage orders" },
                  { value: "Owner", detail: "List inventory and approve requests" },
                  { value: "Delivery", detail: "Track jobs and handoffs" }
                ].map((item) => (
                  <div key={item.value}>
                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-100/70">
                      Workspace
                    </p>
                    <p className="mt-2 text-lg font-semibold">{item.value}</p>
                    <p className="mt-1 text-sm text-white/70">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="relative">
            <div className="rounded-[36px] border border-white/80 bg-white/88 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.28em] text-primary">
                    Welcome back
                  </p>
                  <h2 className="mt-3 text-3xl font-black text-slate-950 sm:text-4xl">Sign in</h2>
                  <p className="mt-3 max-w-md text-sm leading-7 text-slate-600 sm:text-base">
                    Access your BorrowBox admin, owner, renter, or delivery workspace with one
                    account.
                  </p>
                </div>

                <div className="hidden rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-right sm:block">
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary">
                    Fast access
                  </p>
                  <p className="mt-2 text-sm font-medium text-slate-700">
                    Desktop-friendly, mobile-ready
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-2">
                {["Renter", "Owner", "Delivery Agent", "Admin"].map((label) => (
                  <span
                    key={label}
                    className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-primary"
                  >
                    {label}
                  </span>
                ))}
              </div>

              <div className="mt-8 space-y-6">
                <div className="space-y-3">
          {reason === "timeout" && (
                  <div
                    className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800"
                    role="alert"
                  >
                    Your session has expired due to inactivity. Please sign in again.
                  </div>
          )}

          {verified === "1" && (
                  <div
                    className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
                    role="alert"
                  >
                    Account verification completed. You can sign in now.
                  </div>
          )}
                </div>

                <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
            <div>
              <label
                htmlFor="email"
                    className="block text-sm font-medium text-slate-700"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                    className={cn(
                      "mt-2 block w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-blue-100",
                      errors.email && "border-red-500 focus:border-red-500 focus:ring-red-100"
                    )}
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
                    className="block text-sm font-medium text-slate-700"
              >
                Password
              </label>
                  <div className="relative mt-2">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                      className={cn(
                        "block w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 pr-12 text-slate-900 shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-blue-100",
                        errors.password &&
                          "border-red-500 focus:border-red-500 focus:ring-red-100"
                      )}
                  aria-invalid={!!errors.password}
                  aria-describedby={errors.password ? "password-error" : undefined}
                  {...registerField("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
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

                  {requiresTwoFactor && (
                    <div className="rounded-[28px] border border-amber-200 bg-amber-50/80 p-4">
                      <div className="flex items-start gap-3">
                        <div className="rounded-2xl bg-amber-100 p-3 text-amber-700">
                          <KeyRound className="h-5 w-5" />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-amber-950">
                            Extra verification is required
                          </p>
                          <p className="mt-1 text-sm leading-6 text-amber-900/75">
                            Enter the 6-digit code from your authenticator app to finish signing in.
                          </p>
                        </div>
                      </div>

                      <div className="mt-4">
                        <label
                          htmlFor="totpCode"
                          className="block text-sm font-medium text-slate-700"
                        >
                          Security code
                        </label>
                        <input
                          id="totpCode"
                          value={twoFactorCode}
                          onChange={(event) => {
                            setTwoFactorCode(event.target.value);
                            if (twoFactorError) {
                              setTwoFactorError("");
                            }
                          }}
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          placeholder="Enter 6 digits"
                          className={cn(
                            "mt-2 block w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-blue-100",
                            twoFactorError &&
                              "border-red-500 focus:border-red-500 focus:ring-red-100"
                          )}
                        />
                        {twoFactorError && (
                          <p className="mt-2 text-sm text-red-600">{twoFactorError}</p>
                        )}
                      </div>
                    </div>
                  )}

            <div className="flex items-center justify-between">
              <Link
                to="/forgot-password"
                      className="text-sm font-medium text-primary transition hover:text-blue-700 hover:underline"
              >
                Forgot password?
              </Link>
                    <Link
                      to="/register"
                      className="text-sm font-medium text-slate-500 transition hover:text-primary"
                    >
                      New here?
                    </Link>
            </div>

                  <div className="rounded-[28px] border border-slate-200 bg-slate-50 px-4 py-4 text-sm leading-7 text-slate-600">
                    BorrowBox keeps renters, owners, delivery agents, and admins on one cleaner
                    sign-in path so the workspace can adapt after login instead of forcing separate
                    portals.
                  </div>

            <p className="text-center text-sm text-slate-600">
              Don&apos;t have an account yet?{" "}
                    <Link
                      to="/register"
                      className="font-semibold text-primary transition hover:text-blue-700 hover:underline"
                    >
                Choose your roles and sign up
              </Link>
            </p>

            <button
              type="submit"
              disabled={isLoading}
                    className="flex w-full items-center justify-center rounded-2xl bg-primary px-4 py-3 font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-70"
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

              <div className="mt-6 border-t border-slate-200 pt-5 text-center text-xs uppercase tracking-[0.24em] text-slate-400">
                BorrowBox works beautifully on laptop and mobile now
              </div>
            </div>
          </div>
          </section>
        </div>
      </div>
    </div>
  );
}
