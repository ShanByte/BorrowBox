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
  getAvailableWorkspaceRoles,
  getPostLoginPath,
  getWorkspaceHomePath,
  type MemberRole
} from "../../utils/authNavigation";
import { cn } from "../../utils/adminUi";
import { getRoleLabel } from "../../utils/memberUi";
import { normalizePhoneNumber } from "../../utils/phone";
import { useAuthStore } from "../../store/authStore";
import { Logo } from "../../components/Logo";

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
    description: "Publish inventory, review incoming requests, and manage your listings.",
    icon: BadgeCheck
  },
  {
    value: "DELIVERY_AGENT",
    title: "Work as a delivery agent",
    description: "Accept delivery jobs, complete milestones, and update job status.",
    icon: Truck
  }
];

const registerSchema = z
  .object({
    roles: z.array(z.enum(["OWNER", "RENTER", "DELIVERY_AGENT"])).min(1, "Select at least one role"),
    name: z.string().min(1, "Name is required"),
    email: z.string().email("Invalid email address"),
    phone: z.string().min(10, "Phone must be at least 10 digits"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string()
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"]
  });

type RegisterForm = z.infer<typeof registerSchema>;

function getSelectionSummary(roles: MemberRole[]) {
  if (roles.length === 0) {
    return "Choose one or more workspaces to tailor the BorrowBox sign-up flow.";
  }

  if (roles.length === 1) {
    const singleRole = roles[0];

    if (singleRole === "RENTER") {
      return "You will get a renter-focused sign-in path with booking and order access.";
    }

    if (singleRole === "OWNER") {
      return "Your account will be prepared for listing tools and managing requests.";
    }

    return "Your account will be prepared for delivery assignments and job tracking.";
  }

  return "One BorrowBox account can hold multiple roles. You can switch workspaces after signing in.";
}

export function RegisterPage() {
  usePageMeta({
    title: "Create account",
    description:
      "Create a BorrowBox account for renter, owner, and delivery-agent workspaces.",
    noIndex: true,
    path: "/register"
  });

  const [isLoading, setIsLoading] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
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
      toast.success(response.message);

      if (response.verificationRequired) {
        savePendingRegistration({
          name: data.name,
          email: data.email,
          phone: normalizedPhone,
          roles: data.roles,
          delivery: response.delivery
        });
        navigate(
          `/verify-account?email=${encodeURIComponent(data.email)}&phone=${encodeURIComponent(
            normalizedPhone
          )}`,
          { replace: true }
        );
        return;
      }

      if (response.user) {
        clearPendingRegistration();
        setUser(response.user);
        setLoading(false);

        if (getAvailableWorkspaceRoles(response.user).length > 1) {
          toast.success("Signed in. You can switch workspaces from your account menu.");
        }

        navigate(getPostLoginPath(response.user), { replace: true });
        return;
      }

      clearPendingRegistration();
      navigate("/login", { replace: true });
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      toast.error(axiosErr.response?.data?.message || "Registration failed");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,#dbeafe_0%,#f8fafc_36%,#eff6ff_68%,#f8fafc_100%)] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-[1500px]">
        <div className="mb-6 flex items-center justify-between">
          <Link
            to={brandPath}
            className="inline-flex items-center gap-3 rounded-full border border-white/70 bg-white/80 px-3 py-2 shadow-sm backdrop-blur transition hover:border-blue-200 hover:bg-white"
          >
            <Logo compact />
            <span className="text-sm font-semibold text-slate-700">BorrowBox</span>
          </Link>

          <Link
            to="/login"
            className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-primary hover:text-primary"
          >
            Already have an account?
          </Link>
        </div>

        <div className="grid gap-8 xl:grid-cols-[1fr_1.05fr]">
          <section className="rounded-[32px] bg-slate-950 px-8 py-10 text-white shadow-xl">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-lg font-bold">
                BB
              </div>
              <div>
                <p className="text-xl font-bold">BorrowBox</p>
                <p className="text-sm text-white/70">Multi-role account setup</p>
              </div>
            </div>

            <div className="mt-10">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-blue-300">
                Step {step} of 2
              </p>
              <h1 className="mt-4 text-4xl font-black leading-tight">
                Create one account for the work you want to do on BorrowBox.
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-7 text-white/75">
                BorrowBox supports role-based sign-up, so you can register as a renter, an owner,
                a delivery agent, or a combination of those roles from the start.
              </p>
            </div>

            <div className="mt-8 rounded-[28px] border border-white/10 bg-white/5 p-6">
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-white/10 p-3 text-blue-200">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Why we verify before login</p>
                  <p className="mt-2 text-sm leading-7 text-white/70">
                    Every self-service account must complete OTP verification before it can sign
                    in, which keeps owner, renter, and delivery workflows protected from fake
                    registrations.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8 space-y-4">
              {roleOptions.map((option) => {
                const Icon = option.icon;
                const isSelected = selectedRoles.includes(option.value);

                return (
                  <div
                    key={option.value}
                    className={cn(
                      "rounded-[28px] border px-5 py-4 transition",
                      isSelected
                        ? "border-blue-300 bg-blue-400/10"
                        : "border-white/10 bg-white/5"
                    )}
                  >
                    <div className="flex items-start gap-4">
                      <div className="rounded-2xl bg-white/10 p-3 text-blue-200">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-semibold text-white">{option.title}</p>
                        <p className="mt-2 text-sm leading-6 text-white/70">
                          {option.description}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-[32px] border border-gray-200 bg-white p-8 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
                  {step === 1 ? "Choose roles" : "Your details"}
                </p>
                <h2 className="mt-2 text-3xl font-black text-slate-950">
                  {step === 1
                    ? "Start with the roles you need"
                    : "Add the details for your BorrowBox account"}
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">
                  {selectionSummary}
                </p>
              </div>

              {step === 2 && (
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-primary hover:text-primary"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Edit roles
                </button>
              )}
            </div>

            {step === 1 ? (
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
                          "group rounded-[28px] border p-5 text-left transition",
                          isSelected
                            ? "border-primary bg-blue-50 shadow-sm"
                            : "border-slate-200 bg-white hover:border-primary/40 hover:bg-slate-50"
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="rounded-2xl bg-primary/10 p-3 text-primary">
                            <Icon className="h-5 w-5" />
                          </div>
                          <span
                            className={cn(
                              "inline-flex h-7 w-7 items-center justify-center rounded-full border transition",
                              isSelected
                                ? "border-primary bg-primary text-white"
                                : "border-slate-200 text-transparent group-hover:border-primary/40"
                            )}
                          >
                            <Check className="h-4 w-4" />
                          </span>
                        </div>

                        <h3 className="mt-5 text-lg font-semibold text-slate-950">
                          {option.title}
                        </h3>
                        <p className="mt-2 text-sm leading-7 text-slate-600">
                          {option.description}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {errors.roles && (
                  <p className="mt-4 text-sm font-medium text-red-600">
                    {errors.roles.message}
                  </p>
                )}

                {selectedRoles.length > 0 && (
                  <div className="mt-6 rounded-[28px] bg-slate-50 p-5">
                    <p className="text-sm font-semibold text-slate-900">
                      Selected workspaces
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {selectedRoles.map((role) => (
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

                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => void handleContinueToDetails()}
                    className="inline-flex flex-1 items-center justify-center rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-white transition hover:bg-primary/90"
                  >
                    Continue to account details
                  </button>
                  <Link
                    to="/login"
                    className="inline-flex flex-1 items-center justify-center rounded-2xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:border-primary hover:text-primary"
                  >
                    I already have an account
                  </Link>
                </div>
              </div>
            ) : (
              <form className="mt-8 space-y-5" onSubmit={handleSubmit(onSubmit)}>
                <div className="rounded-[28px] bg-slate-50 p-5">
                  <p className="text-sm font-semibold text-slate-900">Roles included on this account</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selectedRoles.map((role) => (
                      <span
                        key={role}
                        className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100"
                      >
                        {getRoleLabel(role)}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                    Full name
                  </label>
                  <input
                    id="name"
                    type="text"
                    autoComplete="name"
                    className={cn(
                      "mt-1 block w-full rounded-2xl border px-4 py-3 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary",
                      errors.name ? "border-red-500" : "border-gray-300"
                    )}
                    aria-invalid={!!errors.name}
                    {...registerField("name")}
                  />
                  {errors.name && (
                    <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
                  )}
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                      Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      className={cn(
                        "mt-1 block w-full rounded-2xl border px-4 py-3 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary",
                        errors.email ? "border-red-500" : "border-gray-300"
                      )}
                      aria-invalid={!!errors.email}
                      {...registerField("email")}
                    />
                    {errors.email && (
                      <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="phone" className="block text-sm font-medium text-gray-700">
                      Phone
                    </label>
                    <input
                      id="phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="9876543210"
                      className={cn(
                        "mt-1 block w-full rounded-2xl border px-4 py-3 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary",
                        errors.phone ? "border-red-500" : "border-gray-300"
                      )}
                      aria-invalid={!!errors.phone}
                      {...registerField("phone")}
                    />
                    {errors.phone && (
                      <p className="mt-1 text-sm text-red-600">{errors.phone.message}</p>
                    )}
                    {!errors.phone && (
                      <p className="mt-1 text-sm text-gray-500">
                        Enter your 10-digit mobile number. BorrowBox formats it for OTP delivery.
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                      Password
                    </label>
                    <input
                      id="password"
                      type="password"
                      autoComplete="new-password"
                      className={cn(
                        "mt-1 block w-full rounded-2xl border px-4 py-3 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary",
                        errors.password ? "border-red-500" : "border-gray-300"
                      )}
                      aria-invalid={!!errors.password}
                      {...registerField("password")}
                    />
                    {errors.password && (
                      <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="confirmPassword"
                      className="block text-sm font-medium text-gray-700"
                    >
                      Confirm password
                    </label>
                    <input
                      id="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      className={cn(
                        "mt-1 block w-full rounded-2xl border px-4 py-3 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary",
                        errors.confirmPassword ? "border-red-500" : "border-gray-300"
                      )}
                      aria-invalid={!!errors.confirmPassword}
                      {...registerField("confirmPassword")}
                    />
                    {errors.confirmPassword && (
                      <p className="mt-1 text-sm text-red-600">
                        {errors.confirmPassword.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-[28px] border border-slate-200 bg-slate-50 p-5">
                  <p className="text-sm font-semibold text-slate-900">What happens next</p>
                  <ul className="mt-3 space-y-2 text-sm leading-7 text-slate-600">
                    <li>1. BorrowBox creates one account with all selected roles.</li>
                    <li>2. Phone verification is currently optional and can be completed later.</li>
                    <li>3. After signup, you will land in the role-aware workspace for this account.</li>
                  </ul>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex flex-1 items-center justify-center rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isLoading ? "Creating account..." : "Create account"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex flex-1 items-center justify-center rounded-2xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:border-primary hover:text-primary"
                  >
                    Back to role selection
                  </button>
                </div>
              </form>
            )}

            <p className="mt-8 text-center text-sm text-gray-600">
              Already have an account?{" "}
              <Link to="/login" className="font-semibold text-primary hover:underline">
                Sign in
              </Link>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
