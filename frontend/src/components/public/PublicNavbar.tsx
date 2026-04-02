import { Menu, Search, UserRound } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";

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
  const navigate = useNavigate();
  const { user, activeRole, isLoading } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const accountPath = useMemo(
    () => getWorkspaceHomePath(user, activeRole),
    [activeRole, user]
  );
  const accountLabel = accountPath === "/dashboard" ? "Admin Console" : "Open App";

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6">
      <div className="mx-auto max-w-7xl rounded-[28px] border border-[#e7ded1]/80 bg-[rgba(255,252,248,0.82)] shadow-[0_24px_80px_-48px_rgba(15,23,42,0.42)] backdrop-blur-xl">
        <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link to="/" className="shrink-0">
            <Logo />
          </Link>

          <nav className="hidden items-center gap-2 rounded-full border border-[#e7ded1] bg-white/85 p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] md:flex">
            {navItems.map((item) => (
              <a
                key={item.label}
                href={item.to}
                className="rounded-full px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-[#f3ede3] hover:text-slate-950"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/tools"
              className="inline-flex items-center gap-2 rounded-full border border-[#e7ded1] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-[#f8f3ea]"
            >
              <Search className="h-4 w-4" />
              Explore
            </Link>
            {user ? (
              <Button
                className="min-w-[148px] bg-slate-950 text-white shadow-[0_18px_40px_-24px_rgba(15,23,42,0.78)] hover:bg-slate-800"
                leadingIcon={<UserRound className="h-4 w-4" />}
                onClick={() => navigate(accountPath)}
              >
                {isLoading ? "Checking..." : accountLabel}
              </Button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-full px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-[#f3ede3]"
                >
                  Log in
                </Link>
                <Button
                  className="bg-slate-950 text-white shadow-[0_18px_40px_-24px_rgba(15,23,42,0.78)] hover:bg-slate-800"
                  onClick={() => navigate("/register")}
                >
                  Get Started
                </Button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((current) => !current)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#e7ded1] bg-white text-slate-700 md:hidden"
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
            "border-t border-[#ebe2d7] bg-[rgba(255,252,248,0.96)] px-4 py-4 transition md:hidden",
            mobileOpen ? "block" : "hidden"
          )}
        >
          <div className="space-y-3">
            {navItems.map((item) => (
              <a
                key={item.label}
                href={item.to}
                onClick={() => setMobileOpen(false)}
                className="block rounded-2xl px-3 py-3 text-sm font-semibold text-slate-700 transition hover:bg-[#f3ede3]"
              >
                {item.label}
              </a>
            ))}
            <NavLink
              to="/tools"
              onClick={() => setMobileOpen(false)}
              className="block rounded-2xl border border-[#e7ded1] px-3 py-3 text-sm font-semibold text-slate-700 transition hover:bg-[#f8f3ea]"
            >
              Explore Tools
            </NavLink>
            {user ? (
              <NavLink
                to={accountPath}
                onClick={() => setMobileOpen(false)}
                className="block rounded-2xl bg-slate-950 px-3 py-3 text-sm font-semibold text-white"
              >
                {accountPath === "/dashboard" ? "Open Admin Console" : "Open My App"}
              </NavLink>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <NavLink
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-2xl border border-[#e7ded1] px-3 py-3 text-center text-sm font-semibold text-slate-700"
                >
                  Log in
                </NavLink>
                <NavLink
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-2xl bg-slate-950 px-3 py-3 text-center text-sm font-semibold text-white"
                >
                  Sign up
                </NavLink>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
