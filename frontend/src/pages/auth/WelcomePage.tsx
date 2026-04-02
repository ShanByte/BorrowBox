import { ArrowRight, BadgeCheck, Boxes, Truck, UserCog } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { Logo } from "../../components/Logo";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useAuthStore } from "../../store/authStore";
import { getPostLoginPath, getRoleHomePath, type BorrowBoxRole } from "../../utils/authNavigation";
import { getRoleLabel } from "../../utils/memberUi";
import { markWelcomeSeen } from "../../utils/welcome";

function getRoleIcon(role: BorrowBoxRole) {
  switch (role) {
    case "OWNER":
      return BadgeCheck;
    case "DELIVERY_AGENT":
      return Truck;
    case "ADMIN":
      return UserCog;
    case "RENTER":
    default:
      return Boxes;
  }
}

export function WelcomePage() {
  usePageMeta({
    title: "Welcome",
    description: "Choose your BorrowBox workspace after signing in.",
    noIndex: true,
    path: "/welcome"
  });

  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const source = searchParams.get("source");

  if (!user) {
    return null;
  }

  const continueToWorkspace = (path?: string) => {
    markWelcomeSeen(user.id);
    navigate(path ?? getPostLoginPath(user), { replace: true });
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,#dbeafe_0%,#f8fafc_36%,#eff6ff_68%,#f8fafc_100%)] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="rounded-[36px] border border-white/80 bg-white/90 p-8 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
          <Logo />

          <p className="mt-8 text-sm font-semibold uppercase tracking-[0.24em] text-primary">
            {source === "signup" ? "Account created" : "Welcome back"}
          </p>
          <h1 className="mt-3 text-4xl font-black text-slate-950">
            Choose where you want to start in BorrowBox.
          </h1>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-600">
            BorrowBox can carry multiple roles on one account. Start with the workspace you want
            right now, and switch again later from Account.
          </p>

          <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {user.roles.map((role) => {
              const Icon = getRoleIcon(role);

              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => continueToWorkspace(getRoleHomePath(role))}
                  className="rounded-[28px] border border-slate-200 bg-slate-50 p-6 text-left transition hover:border-primary hover:bg-blue-50"
                >
                  <div className="inline-flex rounded-2xl bg-primary/10 p-3 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-5 text-xl font-semibold text-slate-950">{getRoleLabel(role)}</h2>
                  <p className="mt-2 text-sm leading-7 text-slate-600">
                    Open the {getRoleLabel(role).toLowerCase()} workspace now.
                  </p>
                  <div className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary">
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-8 flex flex-col gap-3 rounded-[28px] border border-slate-200 bg-slate-50 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-950">Need another role later?</p>
              <p className="mt-2 text-sm leading-7 text-slate-600">
                Account now includes role addition, so you do not need to create a second login.
              </p>
            </div>
            <Link
              to={activeRole === "ADMIN" ? "/account" : "/app/account"}
              className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-primary hover:text-primary"
            >
              Open Account
            </Link>
          </div>

          <button
            type="button"
            onClick={() => continueToWorkspace()}
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-white transition hover:bg-primary/90"
          >
            Continue with my default workspace
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
