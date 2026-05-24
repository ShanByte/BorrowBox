import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  Sparkles,
  Wallet
} from "lucide-react";
import toast from "react-hot-toast";

import { usePageMeta } from "../../hooks/usePageMeta";
import { getStoredActiveRole, useAuthStore } from "../../store/authStore";
import { login } from "../../services/auth.service";
import {
  getPostAuthWorkspacePath,
  getWorkspaceHomePath
} from "../../utils/authNavigation";
import {
  loadPendingRegistration,
  savePendingRegistration
} from "../../utils/pendingRegistration";
import { Logo } from "../../components/Logo";
import { Button } from "../../components/ui/Button";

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

    try {
      const { user: loggedInUser } = await login(data.email, data.password);
      setUser(loggedInUser);
      setLoading(false);
      navigate(getPostAuthWorkspacePath(loggedInUser, getStoredActiveRole(loggedInUser.id)), {
        replace: true
      });
    } catch (err: unknown) {
      const axiosErr = err as {
        response?: {
          status: number;
          data?: {
            message?: string;
            verificationRequired?: boolean;
            email?: string;
            phone?: string;
            otpTtlSeconds?: number;
            delivery?: {
              sms: boolean;
              email: boolean;
            };
          };
        };
      };
      const status = axiosErr.response?.status;
      const message = axiosErr.response?.data?.message;
      const pendingRegistration = loadPendingRegistration();

      if (status === 401) {
        if (
          pendingRegistration &&
          pendingRegistration.email.toLowerCase() === data.email.trim().toLowerCase()
        ) {
          const query = new URLSearchParams({
            email: pendingRegistration.email,
            phone: pendingRegistration.phone
          });

          if (pendingRegistration.otpExpiresAt) {
            query.set("expiresAt", pendingRegistration.otpExpiresAt.toString());
          }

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
          const otpTtlSeconds = axiosErr.response?.data?.otpTtlSeconds;
          const otpExpiresAt = otpTtlSeconds
            ? Date.now() + otpTtlSeconds * 1000
            : pendingRegistration?.otpExpiresAt;
          const delivery = axiosErr.response?.data?.delivery;
          const channels = [
            delivery?.sms ? "SMS" : null,
            delivery?.email ? "email" : null
          ].filter(Boolean);
          const query = new URLSearchParams();

          if (email) {
            query.set("email", email);
          }

          if (phone) {
            query.set("phone", phone);
          }

          if (otpExpiresAt) {
            query.set("expiresAt", otpExpiresAt.toString());
          }

          if (pendingRegistration && otpExpiresAt) {
            savePendingRegistration({
              ...pendingRegistration,
              email,
              phone,
              otpExpiresAt,
              delivery: delivery ?? pendingRegistration.delivery
            });
          }

          toast.error(
            channels.length > 0
              ? `Verify your account first. A fresh OTP was sent by ${channels.join(" and ")}.`
              : "Verify your account first, then try signing in again."
          );

          navigate(`/verify-account${query.size > 0 ? `?${query.toString()}` : ""}`, {
            replace: true
          });
          return;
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
    <div className="min-h-screen bg-[linear-gradient(180deg,#f9fbfe_0%,#f7f9fc_100%)] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1520px]">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link
            to={brandPath}
            className="inline-flex items-center gap-3 rounded-full border border-[rgba(15,42,71,0.08)] bg-white px-4 py-3 shadow-sm transition hover:border-accent"
          >
            <Logo compact />
            <span className="text-sm font-semibold text-primary">Back to BorrowBox</span>
          </Link>

          <Link
            to="/register"
            className="text-sm font-semibold text-muted transition hover:text-primary"
          >
            Create account
          </Link>
        </div>

        <div className="overflow-hidden rounded-[32px] product-card border border-[rgba(15,42,71,0.08)]">
          <div className="grid min-h-[780px] xl:grid-cols-[0.98fr_0.82fr]">
            <section className="relative overflow-hidden bg-[linear-gradient(140deg,#0f2a47_0%,#17395c_55%,#0f2a47_100%)] px-7 py-10 text-white sm:px-10 lg:px-12 lg:py-14">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(0,200,151,0.16),transparent_26%),radial-gradient(circle_at_bottom_left,rgba(245,166,35,0.12),transparent_22%)]" />
              <div className="relative">
                <Logo className="[&_p]:text-white [&_p:last-child]:text-white/70" />

                <div className="mt-12 max-w-2xl">
                  <p className="section-kicker !text-[#7ff0d4]">Sign In To Continue</p>
                  <h1 className="mt-5 text-4xl font-extrabold leading-[0.98] sm:text-5xl xl:text-6xl">
                    Open the workspace that keeps your rentals, listings, and operations moving.
                  </h1>
                  <p className="mt-6 max-w-xl text-base text-white/74 sm:text-lg">
                    BorrowBox brings renter, owner, delivery, and admin activity into one
                    product, with clearer workflows built to feel strong on both desktop and mobile.
                  </p>
                </div>

                <div className="mt-10 grid gap-4 lg:grid-cols-3">
                  {quickHighlights.map((item) => {
                    const Icon = item.icon;

                    return (
                      <div
                        key={item.title}
                        className="rounded-[24px] border border-white/10 bg-white/8 p-5 backdrop-blur-sm"
                      >
                        <div className="inline-flex rounded-[16px] bg-white/12 p-3 text-[#7ff0d4]">
                          <Icon className="h-5 w-5" />
                        </div>
                        <h2 className="mt-5 text-lg font-extrabold">{item.title}</h2>
                        <p className="mt-3 text-sm text-white/72">{item.description}</p>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-10 grid gap-4 rounded-[28px] border border-white/10 bg-white/8 p-5 sm:grid-cols-3">
                  {[
                    { label: "One login", detail: "Renter, owner, delivery, admin" },
                    { label: "Clear flows", detail: "Bookings, listings, and handoffs" },
                    { label: "Responsive", detail: "Designed for desktop and mobile" }
                  ].map((item) => (
                    <div key={item.label}>
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/56">
                        {item.label}
                      </p>
                      <p className="mt-3 text-base font-bold text-white">{item.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="flex items-center justify-center bg-[linear-gradient(180deg,#ffffff_0%,#f7fafc_100%)] px-5 py-10 sm:px-8 lg:px-10">
              <div className="w-full max-w-[460px] rounded-[28px] border border-[rgba(15,42,71,0.08)] bg-white p-7 shadow-card sm:p-8">
                <div className="text-center">
                  <p className="section-kicker">Welcome Back</p>
                  <h2 className="mt-3 text-4xl font-extrabold text-ink">Sign in</h2>
                  <p className="mt-3 text-sm text-muted">
                    Access your BorrowBox workspace with one secure login.
                  </p>
                </div>

                <div className="mt-6 space-y-3">
                  {reason === "timeout" && (
                    <div
                      className="rounded-[18px] border border-[rgba(15,42,71,0.08)] bg-[rgba(15,42,71,0.04)] px-4 py-3 text-sm text-primary"
                      role="alert"
                    >
                      Your session expired due to inactivity. Please sign in again.
                    </div>
                  )}

                  {verified === "1" && (
                    <div
                      className="rounded-[18px] border border-[rgba(56,161,105,0.18)] bg-[rgba(56,161,105,0.08)] px-4 py-3 text-sm text-success"
                      role="alert"
                    >
                      Account verification completed. You can sign in now.
                    </div>
                  )}
                </div>

                <form className="mt-6 space-y-5" onSubmit={handleSubmit(onSubmit)}>
                  <div className="floating-field input-shell">
                    <input
                      id="email"
                      type="email"
                      placeholder="Email"
                      autoComplete="email"
                      aria-invalid={!!errors.email}
                      {...registerField("email")}
                    />
                    <label htmlFor="email">Email address</label>
                  </div>
                  {errors.email && <p className="text-sm text-danger">{errors.email.message}</p>}

                  <div className="input-shell relative">
                    <div className="floating-field">
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Password"
                        autoComplete="current-password"
                        aria-invalid={!!errors.password}
                        {...registerField("password")}
                      />
                      <label htmlFor="password">Password</label>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-2 text-muted transition hover:bg-[rgba(15,42,71,0.06)] hover:text-primary"
                      tabIndex={-1}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-sm text-danger">{errors.password.message}</p>
                  )}

                  <div className="flex items-center justify-between gap-4 text-sm">
                    <Link to="/forgot-password" className="font-semibold text-accent hover:underline">
                      Forgot password?
                    </Link>
                    <Link to="/register" className="font-semibold text-muted hover:text-primary">
                      New here?
                    </Link>
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    className="w-full bg-accent text-white hover:bg-accent-700"
                    trailingIcon={<ArrowRight className="h-4 w-4" />}
                    disabled={isLoading}
                  >
                    {isLoading ? "Signing in..." : "Sign in"}
                  </Button>
                </form>

                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  {["Verified accounts", "Secure access", "Fast workspace switching"].map((item) => (
                    <div
                      key={item}
                      className="rounded-[16px] border border-[rgba(15,42,71,0.08)] bg-[rgba(0,200,151,0.06)] px-3 py-3 text-center text-[11px] font-semibold uppercase tracking-[0.08em] text-primary"
                    >
                      {item}
                    </div>
                  ))}
                </div>

                <p className="mt-6 text-center text-sm text-muted">
                  Need an account?{" "}
                  <Link to="/register" className="font-semibold text-accent hover:underline">
                    Create one here
                  </Link>
                </p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
