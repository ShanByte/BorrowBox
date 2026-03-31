import {
  BadgeCheck,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  PackagePlus,
  Search,
  Truck,
  UserCog,
  Wallet
} from "lucide-react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";

import { RoleSwitcher } from "../member/RoleSwitcher";
import { logout } from "../../services/auth.service";
import { useAuthStore } from "../../store/authStore";
import {
  getMemberWorkspaceRole,
  getRoleHomePath
} from "../../utils/authNavigation";
import { usePageMeta } from "../../hooks/usePageMeta";
import { getRoleLabel } from "../../utils/memberUi";

type NavItem = {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  visible: boolean;
};

function navLinkClassName({ isActive }: { isActive: boolean }) {
  return `flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition ${
    isActive
      ? "bg-primary text-white shadow-sm"
      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
  }`;
}

export function MemberLayout() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const clearUser = useAuthStore((state) => state.clearUser);
  const workspaceRole = getMemberWorkspaceRole(user, activeRole);

  const hasAdminRole = user?.roles.includes("ADMIN") ?? false;
  const homePath = workspaceRole ? getRoleHomePath(workspaceRole) : "/home";
  usePageMeta({
    title: workspaceRole ? `${getRoleLabel(workspaceRole)} workspace` : "Member workspace",
    description:
      "BorrowBox member workspace for renters, owners, and delivery agents.",
    noIndex: true
  });

  const workspaceCopy = {
    OWNER: {
      eyebrow: "Owner workspace",
      title: "Manage listings, booking requests, earnings, and account readiness",
      description:
        "This owner view keeps your tool inventory, add-tool workflow, request approvals, payout visibility, and KYC readiness together."
    },
    RENTER: {
      eyebrow: "Renter workspace",
      title: "Book tools, manage orders, and keep delivery details ready",
      description:
        "This renter view keeps discovery, booking, saved delivery addresses, subscription savings, and order follow-up together."
    },
    DELIVERY_AGENT: {
      eyebrow: "Delivery workspace",
      title: "Accept jobs, complete handoffs, and keep delivery operations moving",
      description:
        "This delivery view keeps nearby jobs, active handoffs, proof collection, payout tracking, and profile readiness together."
    }
  } as const;

  const navItems: NavItem[] =
    workspaceRole === "OWNER"
      ? [
          {
            to: homePath,
            label: "Overview",
            icon: LayoutDashboard,
            visible: true
          },
          {
            to: "/owner/add-tool",
            label: "Add Tool",
            icon: PackagePlus,
            visible: true
          },
          {
            to: "/owner/listings",
            label: "My Listings",
            icon: PackagePlus,
            visible: true
          },
          {
            to: "/owner/requests",
            label: "Requests",
            icon: ClipboardList,
            visible: true
          },
          {
            to: "/owner/earnings",
            label: "Earnings",
            icon: Wallet,
            visible: true
          },
          {
            to: "/app/kyc",
            label: "KYC",
            icon: BadgeCheck,
            visible: true
          },
          {
            to: "/app/account",
            label: "Account",
            icon: UserCog,
            visible: true
          }
        ]
      : workspaceRole === "DELIVERY_AGENT"
        ? [
            {
              to: homePath,
              label: "Dashboard",
              icon: LayoutDashboard,
              visible: true
            },
            {
              to: "/delivery/history",
              label: "History",
              icon: Truck,
              visible: true
            },
            {
              to: "/delivery/earnings",
              label: "Earnings",
              icon: Wallet,
              visible: true
            },
            {
              to: "/delivery/profile",
              label: "Profile",
              icon: UserCog,
              visible: true
            }
          ]
        : [
            {
              to: homePath,
              label: "Overview",
              icon: LayoutDashboard,
              visible: true
            },
            {
              to: "/app/browse",
              label: "Browse Tools",
              icon: Search,
              visible: true
            },
            {
              to: "/my-orders",
              label: "My Orders",
              icon: ClipboardList,
              visible: true
            },
            {
              to: "/subscription",
              label: "Subscription",
              icon: Wallet,
              visible: true
            },
            {
              to: "/profile",
              label: "Profile",
              icon: UserCog,
              visible: true
            },
            {
              to: "/app/kyc",
              label: "KYC",
              icon: BadgeCheck,
              visible: true
            },
            {
              to: "/app/account",
              label: "Security",
              icon: UserCog,
              visible: true
            }
          ];

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Local state still needs to clear even if the network request fails.
    }

    clearUser();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,#dbeafe_0%,#f8fafc_36%,#eff6ff_70%,#f8fafc_100%)]">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <div className="mx-auto flex min-h-screen max-w-[1600px] flex-col gap-6 px-4 py-4 lg:flex-row lg:px-6 lg:py-6">
        <aside className="lg:w-[340px]">
          <div className="sticky top-4 rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <Link
              to={homePath}
              className="group flex items-center gap-3 rounded-3xl transition hover:text-primary"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-white">
                BB
              </div>
              <div>
                <p className="text-lg font-bold text-slate-900 transition group-hover:text-primary">
                  BorrowBox
                </p>
                <p className="text-sm text-slate-500">Open workspace home</p>
              </div>
            </Link>

            <div className="mt-6 rounded-3xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary">
                Signed in as
              </p>
              <h2 className="mt-2 text-lg font-semibold text-slate-900">
                {user?.name ?? "BorrowBox Member"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">{user?.email ?? "No email available"}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {(user?.roles ?? []).map((role) => (
                  <span
                    key={role}
                    className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100"
                  >
                    {getRoleLabel(role)}
                  </span>
                ))}
              </div>

              {workspaceRole && (
                <div className="mt-4 rounded-2xl border border-blue-100 bg-white px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                    Active workspace
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-900">
                    {getRoleLabel(workspaceRole)}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6">
              <RoleSwitcher className="border-slate-200 bg-slate-50 shadow-none" compact />
            </div>

            <nav className="mt-6 space-y-2">
              {navItems
                .filter((item) => item.visible)
                .map((item) => {
                  const Icon = item.icon;

                  return (
                    <NavLink key={item.to} to={item.to} end={item.to === "/app"} className={navLinkClassName}>
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
            </nav>

            {hasAdminRole && (
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600 transition hover:border-primary hover:text-primary"
              >
                Open Admin Console
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut className="h-4 w-4" />
              Log out
            </button>
          </div>
        </aside>

        <div className="flex-1">
          <header className="rounded-[32px] border border-slate-200 bg-white px-6 py-6 shadow-sm lg:px-8">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              {workspaceRole ? workspaceCopy[workspaceRole].eyebrow : "Member workspace"}
            </p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">
              {workspaceRole
                ? workspaceCopy[workspaceRole].title
                : "Owner, renter, and delivery workflows in one place"}
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
              {workspaceRole
                ? workspaceCopy[workspaceRole].description
                : "This workspace changes based on your role, so owners can manage listings, renters can discover and book tools, and delivery agents can work through assigned jobs."}
            </p>
          </header>

          <main id="main-content" className="mt-6">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
