import { Menu, Search, UserRound } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, NavLink } from "react-router-dom";

import { Logo } from "../Logo";
import { Button } from "../ui/Button";
import { cn } from "../../utils/adminUi";
import { useAuthStore } from "../../store/authStore";
import { getWorkspaceHomePath } from "../../utils/authNavigation";

const navItems = [
  { label: "Browse Tools", to: "/tools" },
  { label: "How It Works", to: "/#how-it-works" },
  { label: "Why BorrowBox", to: "/#why-borrowbox" }
];

export function PublicNavbar() {
  const { user, activeRole, isLoading } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const accountPath = useMemo(
    () => getWorkspaceHomePath(user, activeRole),
    [activeRole, user]
  );
  const accountLabel = accountPath === "/dashboard" ? "Admin Console" : "Open App";

  return (
    <header className="sticky top-0 z-40 border-b border-white/70 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <Link to="/" className="shrink-0">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-2 rounded-full border border-slate-200/80 bg-white/85 p-1.5 shadow-sm md:flex">
          {navItems.map((item) => (
            <a
              key={item.label}
              href={item.to}
              className="rounded-full px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            to="/tools"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
          >
            <Search className="h-4 w-4" />
            Explore
          </Link>
          {user ? (
            <Link to={accountPath}>
              <Button className="min-w-[140px]" leadingIcon={<UserRound className="h-4 w-4" />}>
                {isLoading ? "Checking..." : accountLabel}
              </Button>
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-full px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Log in
              </Link>
              <Link to="/register">
                <Button>Get Started</Button>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((current) => !current)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 md:hidden"
          aria-label="Toggle public navigation"
          aria-expanded={mobileOpen}
          aria-controls="public-mobile-navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      <div
        id="public-mobile-navigation"
        className={cn(
          "border-t border-slate-200/70 bg-white/95 px-4 py-4 transition md:hidden",
          mobileOpen ? "block" : "hidden"
        )}
      >
        <div className="mx-auto max-w-7xl space-y-3">
          {navItems.map((item) => (
            <a
              key={item.label}
              href={item.to}
              onClick={() => setMobileOpen(false)}
              className="block rounded-2xl px-3 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
            >
              {item.label}
            </a>
          ))}
          <NavLink
            to="/tools"
            onClick={() => setMobileOpen(false)}
            className="block rounded-2xl border border-slate-200 px-3 py-3 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
          >
            Explore Tools
          </NavLink>
          {user ? (
            <NavLink
              to={accountPath}
              onClick={() => setMobileOpen(false)}
              className="block rounded-2xl bg-primary px-3 py-3 text-sm font-semibold text-white"
            >
              {accountPath === "/dashboard" ? "Open Admin Console" : "Open My App"}
            </NavLink>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <NavLink
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="rounded-2xl border border-slate-200 px-3 py-3 text-center text-sm font-semibold text-slate-700"
              >
                Log in
              </NavLink>
              <NavLink
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="rounded-2xl bg-primary px-3 py-3 text-center text-sm font-semibold text-white"
              >
                Sign up
              </NavLink>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
