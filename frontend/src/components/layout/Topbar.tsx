import { useEffect, useRef, useState } from "react";
import { Bell, ChevronDown, ChevronRight, Moon, Sun } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { logout } from "../../services/auth.service";
import {
  getAdminNotifications,
  markAdminNotificationRead
} from "../../services/notificationAdmin.service";
import { getAdminSocket } from "../../services/socket";
import { useAuthStore } from "../../store/authStore";
import { getMemberWorkspaceHomePath } from "../../utils/authNavigation";
import { Logo } from "../Logo";

type Theme = "light" | "dark";

function formatSegment(segment: string) {
  return segment
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function Topbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const clearUser = useAuthStore((state) => state.clearUser);
  const memberWorkspacePath = getMemberWorkspaceHomePath(user, activeRole);

  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === "undefined") {
      return "light";
    }

    const storedTheme = window.localStorage.getItem("theme");
    if (storedTheme === "light" || storedTheme === "dark") {
      return storedTheme;
    }

    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const notificationsQuery = useQuery({
    queryKey: ["admin", "notifications", "topbar"],
    queryFn: () =>
      getAdminNotifications({
        page: 1,
        limit: 5
      })
  });

  const markReadMutation = useMutation({
    mutationFn: markAdminNotificationRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
    }
  });

  const breadcrumbs = location.pathname
    .split("/")
    .filter(Boolean)
    .map((segment, index, segments) => ({
      label: formatSegment(segment),
      href: `/${segments.slice(0, index + 1).join("/")}`
    }));

  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;
  const notifications = notificationsQuery.data?.items ?? [];
  const displayName = user?.name?.trim() || "BorrowBox Admin";
  const initials = displayName
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
    window.localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    setNotificationsOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;

      if (notificationsRef.current && !notificationsRef.current.contains(target)) {
        setNotificationsOpen(false);
      }

      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const socket = getAdminSocket();
    const handleNotification = () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
    };

    socket.connect();
    socket.on("notification:new", handleNotification);

    return () => {
      socket.off("notification:new", handleNotification);
    };
  }, [queryClient]);

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Clearing local auth state still guarantees a clean logout in the UI.
    }

    clearUser();
    navigate("/login", { replace: true });
  };

  const handleNotificationClick = async (notificationId: string, path: string | null) => {
    try {
      await markReadMutation.mutateAsync(notificationId);
    } catch {
      // We still navigate to keep the admin flow moving.
    }

    setNotificationsOpen(false);
    navigate(path || "/notifications");
  };

  return (
    <header className="fixed left-0 right-0 top-0 z-30 flex h-20 items-center justify-between border-b border-[rgba(15,42,71,0.08)] bg-white/88 px-4 backdrop-blur-xl transition-[left] duration-200 ease-in-out md:left-[var(--sidebar-width)] md:px-6 dark:border-gray-800 dark:bg-gray-900/95">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          to="/dashboard"
          className="hidden shrink-0 rounded-full border border-[rgba(15,42,71,0.08)] bg-white px-3 py-2 shadow-sm transition hover:border-accent hover:text-accent dark:border-gray-700 dark:bg-gray-900 md:inline-flex"
          aria-label="Open BorrowBox dashboard"
        >
          <Logo className="[&_p:last-child]:hidden" />
        </Link>
        <nav className="flex items-center gap-2 overflow-x-auto whitespace-nowrap text-sm text-muted dark:text-gray-400">
          {breadcrumbs.length === 0 ? (
            <span className="font-semibold text-ink dark:text-white">Dashboard</span>
          ) : (
            breadcrumbs.map((crumb, index) => {
              const isLast = index === breadcrumbs.length - 1;

              return (
                <div key={crumb.href} className="flex items-center gap-2">
                  {index > 0 && <ChevronRight className="h-4 w-4" />}
                  {isLast ? (
                    <span className="font-semibold text-ink dark:text-white">
                      {crumb.label}
                    </span>
                  ) : (
                    <Link
                      to={crumb.href}
                      className="transition-colors duration-200 ease-in-out hover:text-accent"
                    >
                      {crumb.label}
                    </Link>
                  )}
                </div>
              );
            })
          )}
        </nav>
      </div>

      <div className="ml-4 flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(15,42,71,0.08)] text-muted transition-colors duration-200 ease-in-out hover:border-accent hover:text-accent dark:border-gray-700 dark:text-gray-300 dark:hover:border-blue-400 dark:hover:text-blue-300"
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>

        <div className="relative" ref={notificationsRef}>
          <button
            type="button"
            onClick={() => {
              setNotificationsOpen((current) => !current);
              setProfileOpen(false);
            }}
            className="relative flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(15,42,71,0.08)] text-muted transition-colors duration-200 ease-in-out hover:border-accent hover:text-accent dark:border-gray-700 dark:text-gray-300 dark:hover:border-blue-400 dark:hover:text-blue-300"
            aria-label="Open notifications"
            aria-expanded={notificationsOpen}
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute right-2 top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 mt-3 w-80 overflow-hidden rounded-[20px] border border-[rgba(15,42,71,0.08)] bg-white shadow-card dark:border-gray-700 dark:bg-gray-900">
              <div className="flex items-center justify-between border-b border-[rgba(15,42,71,0.08)] px-4 py-3 dark:border-gray-800">
                <div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                    Notifications
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {unreadCount} unread items
                  </p>
                </div>
                <Link
                  to="/notifications"
                  className="text-sm font-medium text-primary transition-colors duration-200 ease-in-out hover:text-blue-700"
                >
                  See all
                </Link>
              </div>

              <div className="divide-y divide-gray-100 dark:divide-gray-800">
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void handleNotificationClick(item.id, item.path)}
                      className="block w-full px-4 py-3 text-left transition hover:bg-[rgba(0,200,151,0.08)] dark:hover:bg-blue-500/10"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-1 h-2.5 w-2.5 rounded-full ${
                            item.isRead ? "bg-gray-300 dark:bg-gray-600" : "bg-primary"
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900 dark:text-white">
                            {item.title}
                          </p>
                          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                            {item.body}
                          </p>
                          <p className="mt-2 text-xs text-gray-500 dark:text-gray-500">
                            {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setProfileOpen((current) => !current);
              setNotificationsOpen(false);
            }}
            className="flex items-center gap-3 rounded-full border border-[rgba(15,42,71,0.08)] bg-white px-2 py-1.5 transition-colors duration-200 ease-in-out hover:border-accent dark:border-gray-700"
            aria-label="Open profile menu"
            aria-expanded={profileOpen}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
              {initials || "BB"}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block text-sm font-semibold text-ink dark:text-white">
                {displayName}
              </span>
              <span className="block text-xs font-semibold uppercase tracking-[0.08em] text-muted dark:text-gray-400">Administrator</span>
            </span>
            <ChevronDown className="hidden h-4 w-4 text-muted sm:block dark:text-gray-400" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-3 w-56 overflow-hidden rounded-[20px] border border-[rgba(15,42,71,0.08)] bg-white shadow-card dark:border-gray-700 dark:bg-gray-900">
              <div className="border-b border-[rgba(15,42,71,0.08)] px-4 py-3 dark:border-gray-800">
                <p className="text-sm font-semibold text-ink dark:text-white">
                  {displayName}
                </p>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted dark:text-gray-400">Administrator</p>
              </div>

              <div className="p-2">
                {memberWorkspacePath && (
                  <Link
                    to={memberWorkspacePath}
                    className="block rounded-xl px-3 py-2 text-sm font-semibold text-ink transition-colors duration-200 ease-in-out hover:bg-[rgba(0,200,151,0.08)] hover:text-accent dark:text-gray-300 dark:hover:bg-blue-500/10 dark:hover:text-blue-300"
                  >
                    Member Workspace
                  </Link>
                )}
                <Link
                  to="/account"
                  className="block rounded-xl px-3 py-2 text-sm font-semibold text-ink transition-colors duration-200 ease-in-out hover:bg-[rgba(0,200,151,0.08)] hover:text-accent dark:text-gray-300 dark:hover:bg-blue-500/10 dark:hover:text-blue-300"
                >
                  My Account
                </Link>
              </div>

              <div className="border-t border-[rgba(15,42,71,0.08)] p-2 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => {
                    void handleLogout();
                  }}
                  className="block w-full rounded-xl px-3 py-2 text-left text-sm font-semibold text-danger transition-colors duration-200 ease-in-out hover:bg-[rgba(229,62,62,0.08)] dark:hover:bg-red-500/10"
                >
                  Log Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
