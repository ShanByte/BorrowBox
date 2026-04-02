import { Menu, Search, ChevronDown, UserRound } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

import { Logo } from "../Logo";
import { Button } from "../ui/Button";
import { cn } from "../../utils/adminUi";
import { logout } from "../../services/auth.service";
import { useAuthStore } from "../../store/authStore";
import { getWorkspaceHomePath } from "../../utils/authNavigation";

const navItems = [
  { label: "Browse Tools", to: "/tools" },
  { label: "How It Works", to: "/#how-it-works" },
  { label: "Why BorrowBox", to: "/#why-borrowbox" }
];

function getInitials(name: string | undefined) {
  return (
    name
      ?.trim()
      .split(/\s+/)
      .map((part) => part.charAt(0))
      .join("")
      .slice(0, 2)
      .toUpperCase() || "BB"
  );
}

export function PublicNavbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, activeRole, isLoading, clearUser } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const accountPath = useMemo(
    () => getWorkspaceHomePath(user, activeRole),
    [activeRole, user]
  );

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (profileRef.current && !profileRef.current.contains(target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Local state still clears even when the network request fails.
    }

    clearUser();
    navigate("/login", { replace: true });
  };

  const accountLabel = accountPath === "/dashboard" ? "Admin Console" : "Open Workspace";

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6">
      <div className="glass-shell mx-auto max-w-7xl rounded-[24px] border-b border-[rgba(0,0,0,0.06)]">
        <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link to="/" className="shrink-0">
            <Logo />
          </Link>

          <nav className="hidden items-center gap-8 md:flex">
            {navItems.map((item) => {
              const isActive =
                item.to === "/tools"
                  ? location.pathname.startsWith("/tools")
                  : location.pathname === "/" && location.hash === item.to.replace("/#", "#");

              return (
                <a
                  key={item.label}
                  href={item.to}
                  data-active={isActive ? "true" : "false"}
                  className="nav-underline text-sm font-semibold text-muted transition hover:text-primary"
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <button
              type="button"
              onClick={() => navigate("/tools")}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(15,42,71,0.08)] bg-white text-primary transition hover:border-accent hover:text-accent"
              aria-label="Search tools"
            >
              <Search className="h-4 w-4" />
            </button>

            <Link
              to="/tools"
              className="nav-underline text-sm font-semibold text-muted transition hover:text-primary"
            >
              Explore
            </Link>

            {user ? (
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((current) => !current)}
                  className="inline-flex items-center gap-3 rounded-full border border-[rgba(15,42,71,0.08)] bg-white px-2 py-1.5 shadow-sm transition hover:border-accent"
                  aria-expanded={menuOpen}
                  aria-label="Open account menu"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">
                    {getInitials(user.name)}
                  </span>
                  <span className="hidden text-left lg:block">
                    <span className="block text-sm font-semibold text-ink">{user.name}</span>
                    <span className="block text-xs font-medium uppercase tracking-[0.12em] text-muted">
                      Account
                    </span>
                  </span>
                  <ChevronDown className="mr-1 h-4 w-4 text-muted" />
                </button>

                {menuOpen && (
                  <div className="product-card absolute right-0 mt-3 w-64 overflow-hidden border border-[rgba(15,42,71,0.08)] bg-white p-2">
                    <div className="rounded-[16px] bg-[rgba(15,42,71,0.04)] px-4 py-3">
                      <p className="text-sm font-semibold text-ink">{user.name}</p>
                      <p className="mt-1 text-xs text-muted">{user.email}</p>
                    </div>
                    <div className="mt-2 space-y-1">
                      <button
                        type="button"
                        onClick={() => navigate(accountPath)}
                        className="flex w-full items-center gap-3 rounded-[14px] px-4 py-3 text-left text-sm font-semibold text-ink transition hover:bg-[rgba(0,200,151,0.08)] hover:text-primary"
                      >
                        <UserRound className="h-4 w-4" />
                        {isLoading ? "Checking..." : accountLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate("/app/account")}
                        className="flex w-full items-center gap-3 rounded-[14px] px-4 py-3 text-left text-sm font-semibold text-ink transition hover:bg-[rgba(0,200,151,0.08)] hover:text-primary"
                      >
                        Profile & Settings
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleLogout()}
                        className="flex w-full items-center gap-3 rounded-[14px] px-4 py-3 text-left text-sm font-semibold text-danger transition hover:bg-[rgba(229,62,62,0.08)]"
                      >
                        Log Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="nav-underline text-sm font-semibold text-muted transition hover:text-primary"
                >
                  Login
                </Link>
                <Button
                  className="bg-accent text-white hover:bg-accent-700"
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
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(15,42,71,0.08)] bg-white text-primary md:hidden"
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
            "border-t border-[rgba(15,42,71,0.06)] px-4 py-4 md:hidden",
            mobileOpen ? "block" : "hidden"
          )}
        >
          <div className="space-y-3">
            {navItems.map((item) => (
              <a
                key={item.label}
                href={item.to}
                onClick={() => setMobileOpen(false)}
                className="block rounded-[16px] px-3 py-3 text-sm font-semibold text-ink transition hover:bg-[rgba(15,42,71,0.05)]"
              >
                {item.label}
              </a>
            ))}
            <NavLink
              to="/tools"
              onClick={() => setMobileOpen(false)}
              className="block rounded-[16px] border border-[rgba(15,42,71,0.08)] px-3 py-3 text-sm font-semibold text-primary transition hover:bg-[rgba(15,42,71,0.04)]"
            >
              Explore Tools
            </NavLink>
            {user ? (
              <div className="grid gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate(accountPath);
                  }}
                  className="rounded-[16px] bg-primary px-3 py-3 text-left text-sm font-semibold text-white"
                >
                  {accountLabel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate("/app/account");
                  }}
                  className="rounded-[16px] border border-[rgba(15,42,71,0.08)] px-3 py-3 text-left text-sm font-semibold text-ink"
                >
                  Profile & Settings
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <NavLink
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-[16px] border border-[rgba(15,42,71,0.08)] px-3 py-3 text-center text-sm font-semibold text-ink"
                >
                  Login
                </NavLink>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate("/register");
                  }}
                  className="rounded-[16px] bg-accent px-3 py-3 text-center text-sm font-semibold text-white"
                >
                  Get Started
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
