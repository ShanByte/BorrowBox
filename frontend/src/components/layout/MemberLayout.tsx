import {
  BadgeCheck,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  PackagePlus,
  Search,
  Truck,
  UserCog
} from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";

import { logout } from "../../services/auth.service";
import { useAuthStore } from "../../store/authStore";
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
  const clearUser = useAuthStore((state) => state.clearUser);

  const hasOwnerRole = user?.roles.includes("OWNER") ?? false;
  const hasRenterRole = user?.roles.includes("RENTER") ?? false;
  const hasDeliveryRole = user?.roles.includes("DELIVERY_AGENT") ?? false;

  const navItems: NavItem[] = [
    {
      to: "/app",
      label: "Overview",
      icon: LayoutDashboard,
      visible: true
    },
    {
      to: "/app/browse",
      label: "Browse Tools",
      icon: Search,
      visible: hasRenterRole
    },
    {
      to: "/app/tools",
      label: "My Listings",
      icon: PackagePlus,
      visible: hasOwnerRole
    },
    {
      to: "/app/orders",
      label: "Orders",
      icon: ClipboardList,
      visible: hasOwnerRole || hasRenterRole
    },
    {
      to: "/app/deliveries",
      label: "Deliveries",
      icon: Truck,
      visible: hasDeliveryRole
    },
    {
      to: "/app/kyc",
      label: "KYC",
      icon: BadgeCheck,
      visible: hasOwnerRole || hasRenterRole
    },
    {
      to: "/app/account",
      label: "Account",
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-6 px-4 py-4 lg:flex-row lg:px-6">
        <aside className="lg:w-80">
          <div className="sticky top-4 rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-white">
                BB
              </div>
              <div>
                <p className="text-lg font-bold text-slate-900">BorrowBox</p>
                <p className="text-sm text-slate-500">Member Workspace</p>
              </div>
            </div>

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
          <header className="rounded-[28px] border border-slate-200 bg-white px-6 py-5 shadow-sm">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Role-based experience
            </p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">
              Owner, renter, and delivery workflows in one place
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
              This workspace changes based on your role, so owners can manage listings, renters
              can discover and book tools, and delivery agents can work through assigned jobs.
            </p>
          </header>

          <main className="mt-6">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
