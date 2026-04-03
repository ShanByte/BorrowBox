import {
  BarChart3,
  Bell,
  Building2,
  ChevronLeft,
  CreditCard,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  Users,
  Wrench,
  type LucideIcon
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { NavLink } from "react-router-dom";

import { Logo } from "../Logo";
import { getAdminKycQueue } from "../../services/user.service";
import { getAdminTools } from "../../services/toolAdmin.service";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

const navItems: NavItem[] = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "Users", path: "/users", icon: Users },
  { label: "KYC Review", path: "/admin/kyc", icon: ShieldCheck },
  { label: "Tools", path: "/admin/tools", icon: Wrench },
  { label: "Orders", path: "/orders", icon: ShoppingBag },
  { label: "Payments", path: "/payments", icon: CreditCard },
  { label: "Owner Payouts", path: "/admin/owner-payouts", icon: Building2 },
  { label: "Delivery", path: "/delivery", icon: Truck },
  { label: "Subscriptions", path: "/subscriptions", icon: Star },
  { label: "Reports", path: "/reports", icon: BarChart3 },
  { label: "Notifications", path: "/notifications", icon: Bell },
  { label: "Settings", path: "/settings", icon: Settings }
];

function getDesktopLinkClasses(isActive: boolean, collapsed: boolean) {
  return [
    "group flex h-12 items-center rounded-xl text-sm font-semibold transition-colors duration-200 ease-in-out",
    collapsed ? "justify-center px-0" : "gap-3 px-3",
    isActive
      ? "bg-[rgba(0,200,151,0.18)] text-white shadow-sm"
      : "text-white/72 hover:bg-white/10 hover:text-white dark:text-gray-300 dark:hover:bg-blue-500/10 dark:hover:text-blue-300"
  ].join(" ");
}

function getMobileLinkClasses(isActive: boolean) {
  return [
    "flex min-w-[78px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium transition-colors duration-200 ease-in-out",
    isActive
      ? "bg-primary text-white shadow-sm"
      : "text-primary/70 hover:bg-[rgba(15,42,71,0.04)] hover:text-primary dark:text-gray-300 dark:hover:bg-blue-500/10 dark:hover:text-blue-300"
  ].join(" ");
}

function getBadgeLabel(count: number) {
  return count > 99 ? "99+" : String(count);
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const kycQueueQuery = useQuery({
    queryKey: ["admin", "kyc", "sidebar-summary"],
    queryFn: () => getAdminKycQueue({ status: "PENDING", page: 1, limit: 1 }),
    staleTime: 30_000
  });
  const toolQueueQuery = useQuery({
    queryKey: ["admin", "tools", "sidebar-summary"],
    queryFn: () => getAdminTools({ approvalStatus: "PENDING", page: 1, limit: 1 }),
    staleTime: 30_000
  });

  const kycPendingCount = kycQueueQuery.data?.summary.pending ?? 0;
  const toolPendingCount = toolQueueQuery.data?.summary.pending ?? 0;

  return (
    <>
      <aside
        className="fixed inset-y-0 left-0 z-40 hidden border-r border-[rgba(255,255,255,0.08)] bg-[linear-gradient(180deg,#0f2a47_0%,#15395d_100%)] shadow-[0_22px_70px_-28px_rgba(15,42,71,0.55)] transition-[width] duration-200 ease-in-out dark:border-gray-800 dark:bg-gray-900 md:flex md:flex-col"
        style={{ width: collapsed ? 72 : 256 }}
      >
        <div
          className={`flex h-20 items-center border-b border-white/10 transition-all duration-200 ease-in-out dark:border-gray-800 ${
            collapsed ? "justify-center px-0" : "px-6"
          }`}
        >
          <NavLink
            to="/dashboard"
            className={`flex items-center overflow-hidden ${collapsed ? "justify-center" : "gap-3"}`}
          >
            <Logo compact={collapsed} className={collapsed ? "" : "[&_p]:text-white [&_p:last-child]:text-white/58"} />
            {!collapsed && (
              <span className="hidden" />
            )}
          </NavLink>
        </div>

        <nav className="flex-1 space-y-2 overflow-y-auto px-3 py-5">
          {navItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) => getDesktopLinkClasses(isActive, collapsed)}
              >
                <Icon className="h-5 w-5 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
                {!collapsed && item.path === "/admin/kyc" && kycPendingCount > 0 ? (
                  <span className="ml-auto rounded-full bg-[#f5a623] px-2 py-0.5 text-[11px] font-bold text-[#0f2a47]">
                    {getBadgeLabel(kycPendingCount)}
                  </span>
                ) : null}
                {!collapsed && item.path === "/admin/tools" && toolPendingCount > 0 ? (
                  <span className="ml-auto rounded-full bg-white/16 px-2 py-0.5 text-[11px] font-bold text-white">
                    {getBadgeLabel(toolPendingCount)}
                  </span>
                ) : null}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3 dark:border-gray-800">
          <button
            type="button"
            onClick={onToggle}
            className={`flex h-12 w-full items-center rounded-xl text-sm font-semibold text-white/72 transition-colors duration-200 ease-in-out hover:bg-white/10 hover:text-white dark:text-gray-300 dark:hover:bg-blue-500/10 dark:hover:text-blue-300 ${
              collapsed ? "justify-center px-0" : "gap-3 px-3"
            }`}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <ChevronLeft
              className={`h-5 w-5 shrink-0 transition-transform duration-200 ease-in-out ${
                collapsed ? "rotate-180" : ""
              }`}
            />
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[rgba(15,42,71,0.08)] bg-white/95 px-3 py-2 backdrop-blur md:hidden dark:border-gray-800 dark:bg-gray-900/95">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {navItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => getMobileLinkClasses(isActive)}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" />
                  {item.path === "/admin/kyc" && kycPendingCount > 0 ? (
                    <span className="absolute -right-2 -top-2 rounded-full bg-[#f5a623] px-1.5 py-0.5 text-[9px] font-bold text-[#0f2a47]">
                      {getBadgeLabel(kycPendingCount)}
                    </span>
                  ) : null}
                  {item.path === "/admin/tools" && toolPendingCount > 0 ? (
                    <span className="absolute -right-2 -top-2 rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold text-white">
                      {getBadgeLabel(toolPendingCount)}
                    </span>
                  ) : null}
                </span>
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </>
  );
}
