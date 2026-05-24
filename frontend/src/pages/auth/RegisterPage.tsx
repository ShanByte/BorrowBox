import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BadgeCheck,
  Boxes,
  Check,
  FileCheck2,
  ShieldCheck,
  Truck
} from "lucide-react";
import toast from "react-hot-toast";

import { usePageMeta } from "../../hooks/usePageMeta";
import { register as registerUser } from "../../services/auth.service";
import {
  clearPendingRegistration,
  savePendingRegistration
} from "../../utils/pendingRegistration";
import {
  getPostAuthWorkspacePath,
  getWorkspaceHomePath,
  type MemberRole
} from "../../utils/authNavigation";
import { cn } from "../../utils/adminUi";
import { getRoleLabel } from "../../utils/memberUi";
import { normalizePhoneNumber } from "../../utils/phone";
import { getStoredActiveRole, useAuthStore } from "../../store/authStore";
import { Logo } from "../../components/Logo";
import { Button } from "../../components/ui/Button";

const PASSWORD_HINT =
  "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a digit.";
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

const roleOptions: Array<{
  value: MemberRole;
  title: string;
  description: string;
  icon: typeof Boxes;
}> = [
  {
    value: "RENTER",
    title: "Rent tools",
    description: "Browse listings, book equipment, track orders, and leave reviews.",
    icon: Boxes
  },
  {
    value: "OWNER",
    title: "List my tools",
    description: "Publish inventory, manage requests, and keep listings live.",
    icon: BadgeCheck
  },
  {
    value: "DELIVERY_AGENT",
    title: "Work as a delivery agent",
    description: "Accept delivery jobs, complete handoffs, and update job status.",
    icon: Truck
  }
];

const registerSchema = z
  .object({
    roles: z.array(z.enum(["OWNER", "RENTER", "DELIVERY_AGENT"])).min(1, "Select at least one role"),
    name: z.string().min(1, "Name is required"),
    email: z.string().email("Invalid email address"),
    phone: z.string().min(10, "Phone must be at least 10 digits"),
    password: z.string().min(8, PASSWORD_HINT).regex(PASSWORD_REGEX, PASSWORD_HINT),
    confirmPassword: z.string()
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"]
  });

type RegisterForm = z.infer<typeof registerSchema>;

function getSelectionSummary(roles: MemberRole[]) {
  if (roles.length === 0) {
    return "Choose one or more roles and BorrowBox will shape the account around them.";
  }

  if (roles.length === 1) {
    const singleRole = roles[0];

    if (singleRole === "RENTER") {
      return "You will start in a renter-ready workspace with bookings, saved addresses, and subscriptions.";
    }

    if (singleRole === "OWNER") {
      return "You will start in an owner-ready workspace for listings, requests, and earnings.";
    }

    return "You will start in a delivery-ready workspace for jobs, earnings, and handoffs.";
  }

  return "One BorrowBox account can carry multiple roles, and you can switch workspaces after login.";
}

const policySections = [
  {
    title: "Platform access and account use",
    body:
      "BorrowBox creates one account that can carry renter, owner, and delivery roles. You are responsible for accurate details and compliant use of the platform."
  },
  {
    title: "Bookings, listings, and trust",
    body:
      "Owners must provide truthful listings. Renters must return tools in the agreed condition. Delivery participants must follow handoff and proof workflows."
  },
  {
    title: "Privacy and verification",
    body:
      "BorrowBox stores the operational information required to run the marketplace, including account, booking, and moderation data."
  }
];

export function RegisterPage() {
  usePageMeta({
    title: "Create account",
    description:
      "Create a BorrowBox account for renter, owner, and delivery-agent workspaces.",
    noIndex: true,
    path: "/register"
  });

  const [isLoading, setIsLoading] = useState(false);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const navigate = useNavigate();
  const { setUser, setLoading, user, activeRole } = useAuthStore();
  const brandPath = useMemo(
    () => (user ? getWorkspaceHomePath(user, activeRole) : "/"),
    [activeRole, user]
  );

  const {
    register: registerField,
    handleSubmit,
    formState: { errors },
    setValue,
    trigger,
    watch
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      roles: [],
      name: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: ""
    }
  });

  const selectedRoles = watch("roles");
  const selectionSummary = useMemo(
    () => getSelectionSummary(selectedRoles),
    [selectedRoles]
  );

  const toggleRole = (role: MemberRole) => {
    const nextRoles = selectedRoles.includes(role)
      ? selectedRoles.filter((selectedRole) => selectedRole !== role)
      : [...selectedRoles, role];

    setValue("roles", nextRoles, {
      shouldDirty: true,
      shouldValidate: true
    });
  };

  const handleContinueFromPolicy = () => {
    if (!acceptedTerms || !acceptedPrivacy) {
      toast.error("Accept the Terms and Privacy Policy to continue.");
      return;
    }

    setStep(1);
  };

  const handleContinueToDetails = async () => {
    const isValid = await trigger("roles");

    if (!isValid) {
      return;
    }

    setStep(2);
  };

  const onSubmit = async (data: RegisterForm) => {
    setIsLoading(true);
    try {
      const normalizedPhone = normalizePhoneNumber(data.phone);
      const response = await registerUser({
        name: data.name,
        email: data.email,
        phone: normalizedPhone,
        password: data.password,
        roles: data.roles
      });

      if (response.verificationRequired) {
        const otpTtlSeconds = response.otpTtlSeconds ?? 5 * 60;
        const otpExpiresAt = Date.now() + otpTtlSeconds * 1000;
        const channels = [
          response.delivery.sms ? "SMS" : null,
          response.delivery.email ? "email" : null
        ].filter(Boolean);

        savePendingRegistration({
          name: data.name,
          email: data.email,
          phone: normalizedPhone,
          roles: data.roles,
          otpExpiresAt,
          delivery: response.delivery
        });
        toast.success(
          channels.length > 0
            ? `Check your ${channels.join(" and ")} for the 6-digit OTP.`
            : "Check your email for the 6-digit OTP."
        );

        const query = new URLSearchParams({
          email: data.email,
          phone: normalizedPhone,
          expiresAt: otpExpiresAt.toString()
        });

        navigate(
          `/verify-account?${query.toString()}`,
          { replace: true }
        );
        return;
      }

      toast.success(response.message);

      if (response.user) {
        clearPendingRegistration();
        setUser(response.user);
        setLoading(false);
        navigate(
          getPostAuthWorkspacePath(response.user, getStoredActiveRole(response.user.id)),
          { replace: true }
        );
        return;
      }

      clearPendingRegistration();
      navigate("/login", { replace: true });
    } catch (err: unknown) {
      const axiosErr = err as {
        code?: string;
        response?: { data?: { message?: string } };
      };

      toast.error(
        axiosErr.code === "ECONNABORTED"
          ? "Account creation took too long. Please try again."
          : axiosErr.response?.data?.message || "Registration failed"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const canContinueFromPolicy = acceptedTerms && acceptedPrivacy;

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f9fbfe_0%,#f7f9fc_100%)] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link
            to={brandPath}
            className="inline-flex items-center gap-3 rounded-full border border-[rgba(15,42,71,0.08)] bg-white px-4 py-3 shadow-sm transition hover:border-accent"
          >
            <Logo compact />
            <span className="text-sm font-semibold text-primary">Back to BorrowBox</span>
          </Link>

          <Link to="/login" className="text-sm font-semibold text-muted transition hover:text-primary">
            Already have an account?
          </Link>
        </div>

        <div className="grid gap-8 xl:grid-cols-[0.92fr_1.08fr]">
          <section className="overflow-hidden rounded-[32px] bg-[linear-gradient(145deg,#0f2a47_0%,#17395c_55%,#0f2a47_100%)] px-8 py-10 text-white shadow-card">
            <Logo className="[&_p]:text-white [&_p:last-child]:text-white/70" />

            <div className="mt-10">
              <p className="section-kicker !text-[#7ff0d4]">Create Your Account</p>
              <h1 className="mt-5 text-4xl font-extrabold leading-[0.98] sm:text-5xl">
                One BorrowBox account can carry the rental roles your work actually needs.
              </h1>
              <p className="mt-5 text-sm text-white/74 sm:text-base">
                Review the platform rules first, choose the workspaces you want, and then finish
                the account details in one clean setup flow.
              </p>
            </div>

            <div className="mt-10 grid gap-4">
              {[
                "Accept the platform terms before signup continues",
                "Choose renter, owner, and delivery roles on one account",
                "Finish with a clean details form instead of multiple portals"
              ].map((item) => (
                <div
                  key={item}
                  className="rounded-[22px] border border-white/10 bg-white/8 px-5 py-4 text-sm text-white/78"
                >
                  {item}
                </div>
              ))}
            </div>

            <div className="mt-10 rounded-[28px] border border-white/10 bg-white/8 p-5">
              <div className="flex items-start gap-3">
                <div className="rounded-[16px] bg-white/12 p-3 text-[#7ff0d4]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-lg font-extrabold text-white">What this setup unlocks</p>
                  <p className="mt-3 text-sm text-white/72">
                    BorrowBox keeps renting, listing, and delivery workspaces under one trusted
                    account so people do not have to create multiple profiles just to operate.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-[32px] border border-[rgba(15,42,71,0.08)] bg-white p-7 shadow-card sm:p-8">
            <div className="flex items-center gap-4">
              {[
                { id: 0, label: "Terms" },
                { id: 1, label: "Roles" },
                { id: 2, label: "Details" }
              ].map((item, index) => {
                const isComplete = step > item.id;
                const isCurrent = step === item.id;

                return (
                  <div key={item.id} className="flex flex-1 items-center gap-3">
                    <div
                      className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-sm font-extrabold",
                        isComplete || isCurrent
                          ? "border-accent bg-accent text-white"
                          : "border-[rgba(15,42,71,0.12)] bg-white text-muted"
                      )}
                    >
                      {isComplete ? <Check className="h-4 w-4" /> : `0${item.id + 1}`}
                    </div>
                    <div className="hidden min-w-0 sm:block">
                      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                        Step {item.id + 1}
                      </p>
                      <p className={cn("text-sm font-semibold", isCurrent ? "text-primary" : "text-ink")}>
                        {item.label}
                      </p>
                    </div>
                    {index < 2 && (
                      <div className="hidden h-[2px] flex-1 rounded-full bg-[rgba(15,42,71,0.08)] sm:block" />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-8">
              <p className="section-kicker">
                {step === 0 ? "Before You Start" : step === 1 ? "Choose Roles" : "Account Details"}
              </p>
              <h2 className="mt-3 text-3xl font-extrabold text-ink">
                {step === 0
                  ? "Review the platform terms first"
                  : step === 1
                    ? "Select the roles you want on this account"
                    : "Finish the account details cleanly"}
              </h2>
              <p className="mt-3 text-sm text-muted">
                {step === 0
                  ? "BorrowBox asks for trust and policy acceptance before role selection and account creation."
                  : selectionSummary}
              </p>
            </div>

            {step === 0 ? (
              <div className="mt-8 space-y-5">
                <div className="rounded-[24px] border border-[rgba(15,42,71,0.08)] bg-[rgba(15,42,71,0.03)] px-5 py-4">
                  <div className="flex items-start gap-3">
                    <div className="rounded-[16px] bg-[rgba(0,200,151,0.12)] p-3 text-accent">
                      <FileCheck2 className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-lg font-extrabold text-ink">Platform trust basics</p>
                      <p className="mt-2 text-sm text-muted">
                        BorrowBox connects renters, owners, and delivery agents around tool
                        rentals, so account authenticity, listing honesty, and operational clarity
                        matter from the start.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  {policySections.map((section) => (
                    <details
                      key={section.title}
                      className="rounded-[20px] border border-[rgba(15,42,71,0.08)] bg-white px-5 py-4"
                    >
                      <summary className="cursor-pointer list-none text-base font-bold text-ink">
                        {section.title}
                      </summary>
                      <p className="mt-3 text-sm text-muted">{section.body}</p>
                    </details>
                  ))}
                </div>

                <label className="flex items-start gap-3 rounded-[20px] border border-[rgba(15,42,71,0.08)] px-5 py-4">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(event) => setAcceptedTerms(event.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-accent focus:ring-accent"
                  />
                  <span className="text-sm text-muted">
                    I have read and agree to the{" "}
                    <Link to="/terms" className="font-semibold text-accent hover:underline">
                      Terms and Conditions
                    </Link>
                    .
                  </span>
                </label>

                <label className="flex items-start gap-3 rounded-[20px] border border-[rgba(15,42,71,0.08)] px-5 py-4">
                  <input
                    type="checkbox"
                    checked={acceptedPrivacy}
                    onChange={(event) => setAcceptedPrivacy(event.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-accent focus:ring-accent"
                  />
                  <span className="text-sm text-muted">
                    I have read and agree to the{" "}
                    <Link to="/privacy" className="font-semibold text-accent hover:underline">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </label>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button
                    type="button"
                    className="flex-1"
                    onClick={handleContinueFromPolicy}
                    disabled={!canContinueFromPolicy}
                  >
                    Continue to role selection
                  </Button>
                  <Button type="button" variant="secondary" className="flex-1" onClick={() => navigate("/login")}>
                    I already have an account
                  </Button>
                </div>
              </div>
            ) : step === 1 ? (
              <div className="mt-8">
                <div className="grid gap-4 md:grid-cols-3">
                  {roleOptions.map((option) => {
                    const Icon = option.icon;
                    const isSelected = selectedRoles.includes(option.value);

                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => toggleRole(option.value)}
                        className={cn(
                          "product-card product-card--interactive relative border p-6 text-left",
                          isSelected
                            ? "border-accent bg-[rgba(0,200,151,0.08)]"
                            : "border-[rgba(15,42,71,0.08)] bg-white"
                        )}
                      >
                        <span
                          className={cn(
                            "absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border",
                            isSelected
                              ? "border-accent bg-accent text-white"
                              : "border-[rgba(15,42,71,0.12)] bg-white text-transparent"
                          )}
                        >
                          <Check className="h-4 w-4" />
                        </span>
                        <div className="inline-flex rounded-[16px] bg-[rgba(15,42,71,0.06)] p-3 text-primary">
                          <Icon className="h-5 w-5" />
                        </div>
                        <h3 className="mt-8 text-xl font-extrabold text-ink">{option.title}</h3>
                        <p className="mt-3 text-sm text-muted">{option.description}</p>
                      </button>
                    );
                  })}
                </div>

                {errors.roles && <p className="mt-4 text-sm text-danger">{errors.roles.message}</p>}

                {selectedRoles.length > 0 && (
                  <div className="mt-6 rounded-[24px] border border-[rgba(15,42,71,0.08)] bg-[rgba(15,42,71,0.03)] p-5">
                    <p className="text-sm font-semibold text-ink">Selected roles</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {selectedRoles.map((role) => (
                        <span
                          key={role}
                          className="rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-accent ring-1 ring-inset ring-[rgba(0,200,151,0.18)]"
                        >
                          {getRoleLabel(role)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <Button type="button" className="flex-1" onClick={() => void handleContinueToDetails()}>
                    Continue to details
                  </Button>
                  <Button type="button" variant="secondary" className="flex-1" onClick={() => setStep(0)}>
                    Back to terms
                  </Button>
                </div>
              </div>
            ) : (
              <form className="mt-8 space-y-6" onSubmit={handleSubmit(onSubmit)}>
                <div className="rounded-[24px] border border-[rgba(15,42,71,0.08)] bg-[rgba(15,42,71,0.03)] p-5">
                  <p className="text-sm font-semibold text-ink">Roles included on this account</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selectedRoles.map((role) => (
                      <span
                        key={role}
                        className="rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-accent ring-1 ring-inset ring-[rgba(0,200,151,0.18)]"
                      >
                        {getRoleLabel(role)}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <label htmlFor="name" className="mb-2 block text-sm font-semibold text-ink">
                      Full name
                    </label>
                    <div className="input-shell px-4">
                      <input
                        id="name"
                        type="text"
                        autoComplete="name"
                        className="w-full border-0 bg-transparent py-4 text-sm text-ink outline-none"
                        aria-invalid={!!errors.name}
                        {...registerField("name")}
                      />
                    </div>
                    {errors.name && <p className="mt-2 text-sm text-danger">{errors.name.message}</p>}
                  </div>

                  <div>
                    <label htmlFor="email" className="mb-2 block text-sm font-semibold text-ink">
                      Email
                    </label>
                    <div className="input-shell px-4">
                      <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        className="w-full border-0 bg-transparent py-4 text-sm text-ink outline-none"
                        aria-invalid={!!errors.email}
                        {...registerField("email")}
                      />
                    </div>
                    {errors.email && <p className="mt-2 text-sm text-danger">{errors.email.message}</p>}
                  </div>

                  <div>
                    <label htmlFor="phone" className="mb-2 block text-sm font-semibold text-ink">
                      Phone
                    </label>
                    <div className="input-shell px-4">
                      <input
                        id="phone"
                        type="tel"
                        autoComplete="tel"
                        placeholder="9876543210"
                        className="w-full border-0 bg-transparent py-4 text-sm text-ink outline-none placeholder:text-muted"
                        aria-invalid={!!errors.phone}
                        {...registerField("phone")}
                      />
                    </div>
                    {errors.phone ? (
                      <p className="mt-2 text-sm text-danger">{errors.phone.message}</p>
                    ) : (
                      <p className="mt-2 text-sm text-muted">
                        Enter your 10-digit mobile number. BorrowBox formats it automatically.
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="password" className="mb-2 block text-sm font-semibold text-ink">
                      Password
                    </label>
                    <div className="input-shell px-4">
                      <input
                        id="password"
                        type="password"
                        autoComplete="new-password"
                        className="w-full border-0 bg-transparent py-4 text-sm text-ink outline-none"
                        aria-invalid={!!errors.password}
                        {...registerField("password")}
                      />
                    </div>
                    {errors.password ? (
                      <p className="mt-2 text-sm text-danger">{errors.password.message}</p>
                    ) : (
                      <p className="mt-2 text-sm text-muted">{PASSWORD_HINT}</p>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label htmlFor="confirmPassword" className="mb-2 block text-sm font-semibold text-ink">
                      Confirm password
                    </label>
                    <div className="input-shell px-4">
                      <input
                        id="confirmPassword"
                        type="password"
                        autoComplete="new-password"
                        className="w-full border-0 bg-transparent py-4 text-sm text-ink outline-none"
                        aria-invalid={!!errors.confirmPassword}
                        {...registerField("confirmPassword")}
                      />
                    </div>
                    {errors.confirmPassword && (
                      <p className="mt-2 text-sm text-danger">{errors.confirmPassword.message}</p>
                    )}
                  </div>
                </div>

                <div className="rounded-[24px] border border-[rgba(15,42,71,0.08)] bg-[rgba(15,42,71,0.03)] p-5">
                  <p className="text-sm font-semibold text-ink">What happens next</p>
                  <ul className="mt-3 space-y-2 text-sm text-muted">
                    <li>1. BorrowBox creates one account with every selected role.</li>
                    <li>2. If you have multiple roles, BorrowBox opens a workspace chooser.</li>
                    <li>3. Missing roles can be added later from Account without opening a second account.</li>
                  </ul>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button type="submit" className="flex-1" disabled={isLoading}>
                    {isLoading ? "Creating account..." : "Create account"}
                  </Button>
                  <Button type="button" variant="secondary" className="flex-1" onClick={() => setStep(1)}>
                    Back to role selection
                  </Button>
                </div>
              </form>
            )}

            {step > 0 && (
              <div className="mt-8 flex justify-start">
                <button
                  type="button"
                  onClick={() => setStep((current) => (current === 2 ? 1 : 0))}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-muted transition hover:text-primary"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Go back one step
                </button>
              </div>
            )}

            <p className="mt-8 text-center text-sm text-muted">
              Already have an account?{" "}
              <Link to="/login" className="font-semibold text-accent hover:underline">
                Sign in
              </Link>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
