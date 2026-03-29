import {
  BarChart3,
  Bell,
  ChevronLeft,
  CreditCard,
  LayoutDashboard,
  Settings,
  ShoppingBag,
  Star,
  Truck,
  Users,
  Wrench,
  type LucideIcon
} from "lucide-react";
import { NavLink } from "react-router-dom";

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
  { label: "Tools", path: "/admin/tools", icon: Wrench },
  { label: "Orders", path: "/orders", icon: ShoppingBag },
  { label: "Payments", path: "/payments", icon: CreditCard },
  { label: "Delivery", path: "/delivery", icon: Truck },
  { label: "Subscriptions", path: "/subscriptions", icon: Star },
  { label: "Reports", path: "/reports", icon: BarChart3 },
  { label: "Notifications", path: "/notifications", icon: Bell },
  { label: "Settings", path: "/settings", icon: Settings }
];

const mobileNavItems = [
  navItems[0],
  navItems[3],
  navItems[4],
  navItems[8],
  navItems[9]
];

function getDesktopLinkClasses(isActive: boolean, collapsed: boolean) {
  return [
    "group flex h-12 items-center rounded-xl text-sm font-medium transition-colors duration-200 ease-in-out",
    collapsed ? "justify-center px-0" : "gap-3 px-3",
    isActive
      ? "bg-primary text-white shadow-sm"
      : "text-gray-600 hover:bg-blue-50 hover:text-primary dark:text-gray-300 dark:hover:bg-blue-500/10 dark:hover:text-blue-300"
  ].join(" ");
}

function getMobileLinkClasses(isActive: boolean) {
  return [
    "flex flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium transition-colors duration-200 ease-in-out",
    isActive
      ? "bg-primary text-white shadow-sm"
      : "text-gray-600 hover:bg-blue-50 hover:text-primary dark:text-gray-300 dark:hover:bg-blue-500/10 dark:hover:text-blue-300"
  ].join(" ");
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  return (
    <>
      <aside
        className="fixed inset-y-0 left-0 z-40 hidden border-r border-gray-200 bg-white shadow-sm transition-[width] duration-200 ease-in-out dark:border-gray-800 dark:bg-gray-900 md:flex md:flex-col"
        style={{ width: collapsed ? 72 : 256 }}
      >
        <div
          className={`flex h-20 items-center border-b border-gray-200 transition-all duration-200 ease-in-out dark:border-gray-800 ${
            collapsed ? "justify-center px-0" : "px-6"
          }`}
        >
          <NavLink
            to="/dashboard"
            className={`flex items-center overflow-hidden ${collapsed ? "justify-center" : "gap-3"}`}
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-sm font-bold text-white">
              BB
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-gray-900 dark:text-white">
                  BorrowBox
                </p>
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                  Admin Console
                </p>
              </div>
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
                {!collapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-gray-200 p-3 dark:border-gray-800">
          <button
            type="button"
            onClick={onToggle}
            className={`flex h-12 w-full items-center rounded-xl text-sm font-medium text-gray-600 transition-colors duration-200 ease-in-out hover:bg-blue-50 hover:text-primary dark:text-gray-300 dark:hover:bg-blue-500/10 dark:hover:text-blue-300 ${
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

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 px-3 py-2 backdrop-blur md:hidden dark:border-gray-800 dark:bg-gray-900/95">
        <div className="flex items-center gap-2">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => getMobileLinkClasses(isActive)}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </>
  );
}
