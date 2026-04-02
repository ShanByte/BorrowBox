import { ArrowRight, BadgeCheck, Boxes, ShieldCheck, Truck, UserCog } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";

import { Logo } from "../../components/Logo";
import { Button } from "../../components/ui/Button";
import { usePageMeta } from "../../hooks/usePageMeta";
import { getStoredActiveRole, useAuthStore } from "../../store/authStore";
import {
  getAvailableWorkspaceRoles,
  getPostAuthWorkspacePath,
  getRoleHomePath,
  type BorrowBoxRole
} from "../../utils/authNavigation";
import { getRoleLabel } from "../../utils/memberUi";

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

function getRoleCopy(role: BorrowBoxRole) {
  switch (role) {
    case "OWNER":
      return "Manage listings, approve requests, and monitor earnings from one workspace.";
    case "DELIVERY_AGENT":
      return "Accept jobs, track handoffs, and keep delivery operations moving.";
    case "ADMIN":
      return "Open the verified admin console for oversight, approvals, and platform operations.";
    case "RENTER":
    default:
      return "Browse tools, manage bookings, and keep delivery details ready for checkout.";
  }
}

export function ChooseWorkspacePage() {
  usePageMeta({
    title: "Choose workspace",
    description: "Select the BorrowBox workspace you want to open.",
    noIndex: true,
    path: "/choose-workspace"
  });

  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const setActiveRole = useAuthStore((state) => state.setActiveRole);
  const roles = getAvailableWorkspaceRoles(user);
  const rememberedRole = user ? getStoredActiveRole(user.id) : null;

  if (!user) {
    return null;
  }

  if (roles.length <= 1) {
    return <Navigate to={getPostAuthWorkspacePath(user, rememberedRole)} replace />;
  }

  const accountPath = roles.some((role) => role !== "ADMIN") ? "/app/account" : "/account";

  const openWorkspace = (role: BorrowBoxRole) => {
    setActiveRole(role);
    navigate(getRoleHomePath(role), { replace: true });
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(135deg,#f4fbf9_0%,#f7f9fc_42%,#eef5fb_100%)] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1280px]">
        <div className="overflow-hidden rounded-[36px] border border-[rgba(15,42,71,0.08)] bg-white shadow-card">
          <div className="grid lg:grid-cols-[0.92fr_1.08fr]">
            <section className="relative overflow-hidden bg-[linear-gradient(150deg,#0f2a47_0%,#17395c_58%,#0f2a47_100%)] px-8 py-10 text-white sm:px-10 lg:px-12 lg:py-14">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(0,200,151,0.18),transparent_26%),radial-gradient(circle_at_bottom_left,rgba(245,166,35,0.15),transparent_26%)]" />
              <div className="relative">
                <Logo className="[&_p]:text-white [&_p:last-child]:text-white/70" />

                <p className="mt-12 text-sm font-semibold uppercase tracking-[0.24em] text-[#7ff0d4]">
                  Choose Workspace
                </p>
                <h1 className="mt-5 text-4xl font-extrabold leading-[0.98] sm:text-5xl">
                  Open the BorrowBox workspace you want right now.
                </h1>
                <p className="mt-6 max-w-xl text-base text-white/74">
                  One account can carry renter, owner, delivery, and admin access. Pick the
                  workspace you want to enter, and BorrowBox will remember it for next time.
                </p>

                <div className="mt-8 rounded-[26px] border border-white/10 bg-white/8 p-5 backdrop-blur-sm">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/56">
                    Signed in as
                  </p>
                  <p className="mt-3 text-2xl font-extrabold text-white">{user.name}</p>
                  <p className="mt-2 text-sm text-white/72">{user.email}</p>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {roles.map((role) => (
                      <span
                        key={role}
                        className="rounded-full border border-white/12 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-white"
                      >
                        {getRoleLabel(role)}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-6 rounded-[26px] border border-white/10 bg-white/8 p-5 backdrop-blur-sm">
                  <div className="flex items-start gap-3">
                    <div className="rounded-[16px] bg-[#00c897]/16 p-3 text-[#7ff0d4]">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-lg font-extrabold text-white">What changes after this fix</p>
                      <p className="mt-3 text-sm leading-6 text-white/72">
                        BorrowBox no longer drops multi-role users into a random workspace after
                        sign-in. Your last workspace is remembered, and this chooser stays
                        available whenever you want to switch cleanly.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="bg-[linear-gradient(180deg,#ffffff_0%,#f8fbfc_100%)] px-6 py-8 sm:px-8 lg:px-10 lg:py-12">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="section-kicker">Available Workspaces</p>
                  <h2 className="mt-3 text-3xl font-extrabold text-ink">
                    Pick where you want to continue.
                  </h2>
                  <p className="mt-3 max-w-2xl text-sm text-muted">
                    BorrowBox will send you straight back to this workspace after your next sign-in.
                  </p>
                </div>

                <Link
                  to={accountPath}
                  className="hidden rounded-xl border-2 border-accent px-4 py-3 text-sm font-semibold text-accent transition-all hover:bg-accent hover:text-white sm:inline-flex"
                >
                  Manage account
                </Link>
              </div>

              <div className="mt-8 grid gap-4 md:grid-cols-2">
                {roles.map((role) => {
                  const Icon = getRoleIcon(role);
                  const isRemembered = rememberedRole === role;

                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => openWorkspace(role)}
                      className="product-card product-card--interactive group relative overflow-hidden border border-[rgba(15,42,71,0.08)] p-6 text-left"
                    >
                      <div className="absolute inset-y-0 left-0 w-1 rounded-l-[24px] bg-accent" />
                      <div className="flex items-start justify-between gap-4">
                        <div className="inline-flex rounded-[18px] bg-[rgba(15,42,71,0.06)] p-3 text-primary transition group-hover:bg-[rgba(0,200,151,0.12)] group-hover:text-accent">
                          <Icon className="h-5 w-5" />
                        </div>

                        {isRemembered ? (
                          <span className="rounded-full bg-[rgba(0,200,151,0.10)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-accent ring-1 ring-inset ring-[rgba(0,200,151,0.18)]">
                            Last active
                          </span>
                        ) : null}
                      </div>

                      <h3 className="mt-6 text-2xl font-extrabold text-ink">{getRoleLabel(role)}</h3>
                      <p className="mt-3 text-sm leading-6 text-muted">{getRoleCopy(role)}</p>

                      <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-accent">
                        Open workspace
                        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                      </div>
                    </button>
                  );
                })}
              </div>

              <Link
                to={accountPath}
                className="mt-6 inline-flex rounded-xl border-2 border-accent px-4 py-3 text-sm font-semibold text-accent transition-all hover:bg-accent hover:text-white sm:hidden"
              >
                Manage account
              </Link>

              {rememberedRole ? (
                <div className="mt-6 rounded-[24px] border border-[rgba(15,42,71,0.08)] bg-[rgba(15,42,71,0.03)] p-5 text-sm text-muted">
                  BorrowBox will keep remembering{" "}
                  <span className="font-semibold text-ink">{getRoleLabel(rememberedRole)}</span>{" "}
                  as your last workspace until you switch again.
                </div>
              ) : (
                <div className="mt-6 rounded-[24px] border border-[rgba(15,42,71,0.08)] bg-[rgba(15,42,71,0.03)] p-5 text-sm text-muted">
                  No workspace is remembered for this account yet. Once you choose one, BorrowBox
                  will take you there directly next time.
                </div>
              )}

              <div className="mt-6">
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full justify-center"
                  onClick={() => openWorkspace(rememberedRole ?? roles[0])}
                >
                  Continue with my default workspace
                </Button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
