import {
  ArrowLeftRight,
  BadgeCheck,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  PackagePlus,
  PlusCircle,
  Search,
  Truck,
  UserCog,
  Wallet
} from "lucide-react";
import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import { Logo } from "../Logo";
import { AddRoleDrawer } from "../member/AddRoleDrawer";
import { logout } from "../../services/auth.service";
import { useAuthStore } from "../../store/authStore";
import {
  getAvailableWorkspaceRoles,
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
  return `flex items-center gap-3 rounded-[16px] px-4 py-3 text-sm font-semibold transition ${
    isActive
      ? "bg-accent text-white shadow-sm"
      : "text-muted hover:bg-[rgba(15,42,71,0.04)] hover:text-primary"
  }`;
}

export function MemberLayout() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const clearUser = useAuthStore((state) => state.clearUser);
  const [isAddRoleDrawerOpen, setIsAddRoleDrawerOpen] = useState(false);
  const workspaceRole = getMemberWorkspaceRole(user, activeRole);
  const availableRoles = getAvailableWorkspaceRoles(user);

  const hasAdminRole = user?.roles.includes("ADMIN") ?? false;
  const homePath = workspaceRole ? getRoleHomePath(workspaceRole) : "/home";
  const profileAndSettingsPath =
    workspaceRole === "RENTER"
      ? "/profile"
      : workspaceRole === "DELIVERY_AGENT"
        ? "/delivery/profile"
        : "/app/account";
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
            to: "/app/kyc",
            label: "KYC",
            icon: BadgeCheck,
            visible: true
          }
        ];

  const handleSwitchWorkspace = () => {
    if (availableRoles.length <= 1) {
      toast("Add another role to unlock workspace switching.", {
        icon: "i"
      });
      return;
    }

    navigate("/choose-workspace");
  };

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
    <div className="min-h-screen bg-[linear-gradient(180deg,#f9fbfe_0%,#f7f9fc_100%)]">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <div className="mx-auto flex min-h-screen max-w-[1600px] flex-col gap-6 px-4 py-4 lg:flex-row lg:px-6 lg:py-6">
        <aside className="lg:w-[340px]">
          <div className="sticky top-4 rounded-[28px] border border-[rgba(15,42,71,0.08)] bg-white p-6 shadow-card">
            <Link
              to={homePath}
              className="group flex items-center gap-3 rounded-3xl transition hover:text-accent"
            >
              <Logo compact />
              <div>
                <p className="text-lg font-extrabold text-ink transition group-hover:text-accent">
                  BorrowBox
                </p>
                <p className="text-sm font-medium text-muted">Open workspace home</p>
              </div>
            </Link>

            <div className="mt-6 rounded-[24px] bg-[linear-gradient(180deg,#f4fbf8_0%,#ffffff_100%)] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-accent">
                Signed in as
              </p>
              <h2 className="mt-2 text-lg font-extrabold text-ink">
                {user?.name ?? "BorrowBox Member"}
              </h2>
              <p className="mt-1 text-sm text-muted">{user?.email ?? "No email available"}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {(user?.roles ?? []).map((role) => (
                  <span
                    key={role}
                    className="rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-accent ring-1 ring-inset ring-[rgba(0,200,151,0.18)]"
                  >
                    {getRoleLabel(role)}
                  </span>
                ))}
              </div>

              {workspaceRole && (
                <div className="mt-4 rounded-[18px] border border-[rgba(15,42,71,0.08)] bg-white px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
                    Active workspace
                  </p>
                  <p className="mt-2 text-sm font-extrabold text-ink">
                    {getRoleLabel(workspaceRole)}
                  </p>
                </div>
              )}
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
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-[16px] border border-[rgba(15,42,71,0.08)] px-4 py-3 text-sm font-semibold text-primary transition hover:border-accent hover:text-accent"
              >
                Open Admin Console
              </button>
            )}

            <div className="mt-6 border-t border-[rgba(15,42,71,0.08)] pt-6">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
                My Account
              </p>

              <div className="mt-3 space-y-2">
                <NavLink to={profileAndSettingsPath} className={navLinkClassName}>
                  <UserCog className="h-4 w-4" />
                  <span>Profile &amp; Settings</span>
                </NavLink>

                <button
                  type="button"
                  onClick={() => setIsAddRoleDrawerOpen(true)}
                  className="flex w-full items-center gap-3 rounded-[16px] px-4 py-3 text-left text-sm font-semibold text-muted transition hover:bg-[rgba(15,42,71,0.04)] hover:text-primary"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>Add a New Role</span>
                </button>

                <button
                  type="button"
                  onClick={handleSwitchWorkspace}
                  className="flex w-full items-center gap-3 rounded-[16px] px-4 py-3 text-left text-sm font-semibold text-muted transition hover:bg-[rgba(15,42,71,0.04)] hover:text-primary"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                  <span>Switch Workspace</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="flex w-full items-center gap-3 rounded-[16px] px-4 py-3 text-left text-sm font-semibold text-muted transition hover:bg-red-50 hover:text-danger"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          </div>
        </aside>

        <div className="flex-1">
          <header className="rounded-[32px] border border-[rgba(15,42,71,0.08)] bg-[linear-gradient(135deg,#ffffff_0%,#f2f8f7_100%)] px-6 py-6 shadow-card lg:px-8">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-accent">
              {workspaceRole ? workspaceCopy[workspaceRole].eyebrow : "Member workspace"}
            </p>
            <h1 className="mt-2 text-2xl font-extrabold text-ink">
              {workspaceRole
                ? workspaceCopy[workspaceRole].title
                : "Owner, renter, and delivery workflows in one place"}
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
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
      <AddRoleDrawer isOpen={isAddRoleDrawerOpen} onClose={() => setIsAddRoleDrawerOpen(false)} />
    </div>
  );
}
