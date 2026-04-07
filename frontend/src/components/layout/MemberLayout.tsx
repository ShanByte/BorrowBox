import {
  ArrowLeftRight,
  BadgeCheck,
  Bell,
  ClipboardList,
  ChevronLeft,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  PackagePlus,
  PlusCircle,
  Search,
  Star,
  Truck,
  UserCog,
  Wallet
} from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { formatDistanceToNow } from "date-fns";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import { AddRoleDrawer } from "../member/AddRoleDrawer";
import { logout } from "../../services/auth.service";
import {
  getMemberNotifications,
  markAllMemberNotificationsRead,
  markMemberNotificationRead
} from "../../services/notificationMember.service";
import { getRenterSubscriptionSummary } from "../../services/renter.service";
import { getAppSocket } from "../../services/socket";
import { useAuthStore } from "../../store/authStore";
import {
  type BorrowBoxRole,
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

const MEMBER_SIDEBAR_STORAGE_PREFIX = "borrowbox:member-sidebar-collapsed:";
const MEMBER_SIDEBAR_EXPANDED_WIDTH = 340;
const MEMBER_SIDEBAR_COLLAPSED_WIDTH = 88;

function getMemberSidebarStorageKey(role: BorrowBoxRole | null) {
  return `${MEMBER_SIDEBAR_STORAGE_PREFIX}${role ?? "unknown"}`;
}

function getDefaultSidebarState(role: BorrowBoxRole | null) {
  return role === "RENTER";
}

function readStoredSidebarState(role: BorrowBoxRole | null) {
  if (typeof window === "undefined") {
    return getDefaultSidebarState(role);
  }

  const raw = window.localStorage.getItem(getMemberSidebarStorageKey(role));
  if (raw === "true") {
    return true;
  }

  if (raw === "false") {
    return false;
  }

  return getDefaultSidebarState(role);
}

function navLinkClassName({
  isActive,
  collapsed = false
}: {
  isActive: boolean;
  collapsed?: boolean;
}) {
  return `flex items-center gap-3 rounded-[16px] py-3 text-sm font-semibold transition ${
    collapsed ? "justify-center px-0" : "px-4"
  } ${
    isActive
      ? "bg-accent text-white shadow-sm"
      : "text-muted hover:bg-[rgba(15,42,71,0.04)] hover:text-primary"
  }`;
}

function sidebarActionClassName(
  collapsed: boolean,
  tone: "default" | "danger" = "default"
) {
  return [
    "flex w-full items-center rounded-[16px] py-3 text-left text-sm font-semibold transition",
    collapsed ? "justify-center px-0" : "gap-3 px-4",
    tone === "danger"
      ? "text-muted hover:bg-red-50 hover:text-danger"
      : "text-muted hover:bg-[rgba(15,42,71,0.04)] hover:text-primary"
  ].join(" ");
}

export function MemberLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const setActiveRole = useAuthStore((state) => state.setActiveRole);
  const clearUser = useAuthStore((state) => state.clearUser);
  const workspaceRole = getMemberWorkspaceRole(user, activeRole);
  const availableRoles = getAvailableWorkspaceRoles(user);
  const [isAddRoleDrawerOpen, setIsAddRoleDrawerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() =>
    readStoredSidebarState(workspaceRole)
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const hasAdminRole = user?.roles.includes("ADMIN") ?? false;
  const hasRenterRole = user?.roles.includes("RENTER") ?? false;
  const homePath = workspaceRole ? getRoleHomePath(workspaceRole) : "/home";
  const profileAndSettingsPath =
    workspaceRole === "RENTER"
      ? "/profile"
      : workspaceRole === "DELIVERY_AGENT"
        ? "/delivery/profile"
        : "/app/account";
  const memberRoles = availableRoles.filter(
    (role): role is Exclude<BorrowBoxRole, "ADMIN"> => role !== "ADMIN"
  );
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

  const notificationsQuery = useQuery({
    queryKey: ["member", "notifications", "layout"],
    queryFn: () =>
      getMemberNotifications({
        page: 1,
        limit: 6
      }),
    enabled: Boolean(user)
  });

  const subscriptionQuery = useQuery({
    queryKey: ["renter", "subscription", "layout"],
    queryFn: getRenterSubscriptionSummary,
    enabled: hasRenterRole
  });

  const markNotificationReadMutation = useMutation({
    mutationFn: markMemberNotificationRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["member", "notifications"] });
    }
  });

  const markAllNotificationsReadMutation = useMutation({
    mutationFn: markAllMemberNotificationsRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["member", "notifications"] });
    }
  });

  const displayName = user?.name?.trim() || "BorrowBox Member";
  const initials = displayName
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const notifications = notificationsQuery.data?.items ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;
  const hasActiveSubscription = Boolean(subscriptionQuery.data?.currentSubscription);
  const memberSubscriptionPath = "/app/subscription";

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
            to: memberSubscriptionPath,
            label: "Subscriptions",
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
          },
          {
            to: memberSubscriptionPath,
            label: "Subscriptions",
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
            to: memberSubscriptionPath,
            label: "Subscriptions",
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

  useEffect(() => {
    setNotificationsOpen(false);
    setProfileOpen(false);
    setMobileSidebarOpen(false);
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
    setSidebarCollapsed(readStoredSidebarState(workspaceRole));
  }, [workspaceRole]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(
      getMemberSidebarStorageKey(workspaceRole),
      String(sidebarCollapsed)
    );
  }, [sidebarCollapsed, workspaceRole]);

  useEffect(() => {
    const socket = getAppSocket();
    const handleNotification = () => {
      void queryClient.invalidateQueries({ queryKey: ["member", "notifications"] });
    };

    socket.connect();
    socket.on("notification:new", handleNotification);

    return () => {
      socket.off("notification:new", handleNotification);
    };
  }, [queryClient]);

  const handleNotificationClick = async (notificationId: string, path: string | null) => {
    try {
      await markNotificationReadMutation.mutateAsync(notificationId);
    } catch {
      // Keep the notification UX moving even if read-state sync fails.
    }

    setNotificationsOpen(false);

    if (path) {
      navigate(path);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (unreadCount === 0) {
      return;
    }

    try {
      await markAllNotificationsReadMutation.mutateAsync();
    } catch {
      toast.error("Notifications could not be marked as read right now.");
    }
  };

  const handleDirectWorkspaceSwitch = (role: Exclude<BorrowBoxRole, "ADMIN">) => {
    if (workspaceRole === role) {
      return;
    }

    setActiveRole(role);
    setMobileSidebarOpen(false);
    navigate(getRoleHomePath(role), { replace: true });
  };

  const sidebarWidth = sidebarCollapsed
    ? MEMBER_SIDEBAR_COLLAPSED_WIDTH
    : MEMBER_SIDEBAR_EXPANDED_WIDTH;
  const layoutStyles = {
    "--member-sidebar-width": `${sidebarWidth}px`
  } as CSSProperties;

  return (
    <div
      className="min-h-screen bg-[linear-gradient(180deg,#f9fbfe_0%,#f7f9fc_100%)]"
      style={layoutStyles}
    >
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <div className="mx-auto flex min-h-screen max-w-[1600px] flex-col gap-6 px-4 py-4 lg:grid lg:grid-cols-[var(--member-sidebar-width)_minmax(0,1fr)] lg:px-6 lg:py-6">
        <aside className={mobileSidebarOpen ? "block" : "hidden lg:block"}>
          <div
            className={`sticky top-4 rounded-[28px] border border-[rgba(15,42,71,0.08)] bg-white shadow-card transition-all duration-200 ${
              sidebarCollapsed ? "px-3 py-5" : "p-6"
            }`}
          >
            <Link
              to={homePath}
              className={`group flex items-center rounded-3xl transition hover:text-accent ${
                sidebarCollapsed ? "justify-center" : "gap-3"
              }`}
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px] border border-[#d7e3f4] bg-white shadow-soft">
                <img
                  src="/borrowbox-official-logo.jpeg"
                  alt=""
                  aria-hidden="true"
                  className="h-9 w-9 object-contain"
                />
              </div>
              {!sidebarCollapsed ? (
                <div>
                  <p className="text-lg font-extrabold text-ink transition group-hover:text-accent">
                    BorrowBox
                  </p>
                  <p className="text-sm font-medium text-muted">Open workspace home</p>
                </div>
              ) : null}
            </Link>

            <div
              className={`mt-6 rounded-[24px] bg-[linear-gradient(180deg,#f4fbf8_0%,#ffffff_100%)] ${
                sidebarCollapsed ? "px-3 py-4" : "p-4"
              }`}
            >
              {!sidebarCollapsed ? (
                <>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-accent">
                    Signed in as
                  </p>
                  <h2 className="mt-2 text-lg font-extrabold text-ink">
                    {user?.name ?? "BorrowBox Member"}
                  </h2>
                  <p className="mt-1 text-sm text-muted">{user?.email ?? "No email available"}</p>
                </>
              ) : (
                <div className="flex justify-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
                    {initials || "BB"}
                  </span>
                </div>
              )}

              <div className={`mt-4 grid gap-2 ${sidebarCollapsed ? "grid-cols-1" : "grid-cols-2"}`}>
                {memberRoles.map((role) => {
                  const isActiveRole = workspaceRole === role;

                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => handleDirectWorkspaceSwitch(role)}
                      aria-pressed={isActiveRole}
                      aria-label={`Switch to ${getRoleLabel(role)} workspace`}
                      title={getRoleLabel(role)}
                      className={`rounded-full border px-3 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition focus:outline-none focus:ring-2 focus:ring-accent/40 ${
                        isActiveRole
                          ? "border-accent bg-accent text-white shadow-sm"
                          : "border-[rgba(0,200,151,0.18)] bg-white text-accent hover:border-accent hover:bg-accent/10"
                      } ${sidebarCollapsed ? "w-full px-2" : ""}`}
                    >
                      {sidebarCollapsed ? getRoleLabel(role).slice(0, 2) : getRoleLabel(role)}
                    </button>
                  );
                })}
              </div>

              {workspaceRole && (
                <div
                  className={`mt-4 rounded-[18px] border border-[rgba(15,42,71,0.08)] bg-white ${
                    sidebarCollapsed ? "px-3 py-3 text-center" : "px-4 py-3"
                  }`}
                >
                  {!sidebarCollapsed ? (
                    <>
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
                        Active workspace
                      </p>
                      <p className="mt-2 text-sm font-extrabold text-ink">
                        {getRoleLabel(workspaceRole)}
                      </p>
                    </>
                  ) : (
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
                      {getRoleLabel(workspaceRole).slice(0, 2)}
                    </p>
                  )}
                </div>
              )}
            </div>

            <nav className="mt-6 space-y-2">
              {navItems
                .filter((item) => item.visible)
                .map((item) => {
                  const Icon = item.icon;

                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === "/app"}
                      title={sidebarCollapsed ? item.label : undefined}
                      onClick={() => setMobileSidebarOpen(false)}
                      className={({ isActive }) =>
                        navLinkClassName({ isActive, collapsed: sidebarCollapsed })
                      }
                    >
                      <Icon className="h-4 w-4" />
                      {!sidebarCollapsed ? <span>{item.label}</span> : null}
                    </NavLink>
                  );
                })}
            </nav>

            {hasAdminRole && (
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                title={sidebarCollapsed ? "Open Admin Console" : undefined}
                className={`mt-4 inline-flex w-full items-center rounded-[16px] border border-[rgba(15,42,71,0.08)] py-3 text-sm font-semibold text-primary transition hover:border-accent hover:text-accent ${
                  sidebarCollapsed ? "justify-center px-0" : "justify-center gap-2 px-4"
                }`}
              >
                {!sidebarCollapsed ? "Open Admin Console" : "Admin"}
              </button>
            )}

            <div className="mt-6 border-t border-[rgba(15,42,71,0.08)] pt-6">
              {!sidebarCollapsed ? (
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
                  My Account
                </p>
              ) : null}

              <div className="mt-3 space-y-2">
                <NavLink
                  to={profileAndSettingsPath}
                  title={sidebarCollapsed ? "Profile & Settings" : undefined}
                  onClick={() => setMobileSidebarOpen(false)}
                  className={({ isActive }) =>
                    navLinkClassName({ isActive, collapsed: sidebarCollapsed })
                  }
                >
                  <UserCog className="h-4 w-4" />
                  {!sidebarCollapsed ? <span>Profile &amp; Settings</span> : null}
                </NavLink>

                <button
                  type="button"
                  onClick={() => setIsAddRoleDrawerOpen(true)}
                  title={sidebarCollapsed ? "Add a New Role" : undefined}
                  className={sidebarActionClassName(sidebarCollapsed)}
                >
                  <PlusCircle className="h-4 w-4" />
                  {!sidebarCollapsed ? <span>Add a New Role</span> : null}
                </button>

                <button
                  type="button"
                  onClick={handleSwitchWorkspace}
                  title={sidebarCollapsed ? "Switch Workspace" : undefined}
                  className={sidebarActionClassName(sidebarCollapsed)}
                >
                  <ArrowLeftRight className="h-4 w-4" />
                  {!sidebarCollapsed ? <span>Switch Workspace</span> : null}
                </button>

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  title={sidebarCollapsed ? "Log Out" : undefined}
                  className={sidebarActionClassName(sidebarCollapsed, "danger")}
                >
                  <LogOut className="h-4 w-4" />
                  {!sidebarCollapsed ? <span>Log Out</span> : null}
                </button>
              </div>
            </div>

            <div className="mt-6 border-t border-[rgba(15,42,71,0.08)] pt-4">
              <button
                type="button"
                onClick={() => setSidebarCollapsed((current) => !current)}
                className={`flex w-full items-center rounded-[16px] py-3 text-sm font-semibold text-muted transition hover:bg-[rgba(15,42,71,0.04)] hover:text-primary ${
                  sidebarCollapsed ? "justify-center px-0" : "gap-3 px-4"
                }`}
                aria-label={sidebarCollapsed ? "Expand workspace sidebar" : "Collapse workspace sidebar"}
              >
                <ChevronLeft
                  className={`h-4 w-4 transition-transform ${sidebarCollapsed ? "rotate-180" : ""}`}
                />
                {!sidebarCollapsed ? <span>Collapse</span> : null}
              </button>
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="rounded-[32px] border border-[rgba(15,42,71,0.08)] bg-[linear-gradient(135deg,#ffffff_0%,#f2f8f7_100%)] px-6 py-6 shadow-card lg:px-8">
            <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
              <div className="max-w-3xl">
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
              </div>

              <div className="flex flex-wrap items-center gap-3 xl:justify-end">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen((current) => !current)}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(15,42,71,0.08)] bg-white text-muted transition hover:border-accent hover:text-accent lg:hidden"
                  aria-label={mobileSidebarOpen ? "Hide workspace navigation" : "Show workspace navigation"}
                  aria-expanded={mobileSidebarOpen}
                >
                  <Menu className="h-5 w-5" />
                </button>
                <Link
                  to={memberSubscriptionPath}
                  className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white shadow-lg transition-all hover:scale-[1.03] ${
                    hasActiveSubscription
                      ? "bg-[linear-gradient(135deg,#00c897_0%,#0f2a47_100%)] shadow-[0_8px_22px_rgba(15,42,71,0.22)]"
                      : "bg-[linear-gradient(135deg,#f5a623_0%,#ff6b35_100%)] shadow-[0_8px_22px_rgba(245,166,35,0.34)]"
                  }`}
                >
                  <Star className="h-4 w-4" />
                  <span>{hasActiveSubscription ? "Pro Member" : "Plus"}</span>
                </Link>

                <div className="relative" ref={notificationsRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setNotificationsOpen((current) => !current);
                      setProfileOpen(false);
                    }}
                    className="relative flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(15,42,71,0.08)] bg-white text-muted transition hover:border-accent hover:text-accent"
                    aria-label="Open notifications"
                    aria-expanded={notificationsOpen}
                  >
                    <Bell className="h-5 w-5" />
                    {unreadCount > 0 ? (
                      <span className="absolute right-2 top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
                        {unreadCount}
                      </span>
                    ) : null}
                  </button>

                  {notificationsOpen ? (
                    <div className="absolute right-0 z-20 mt-3 w-[360px] overflow-hidden rounded-[24px] border border-[rgba(15,42,71,0.08)] bg-white shadow-card-hover">
                      <div className="flex items-center justify-between border-b border-[rgba(15,42,71,0.08)] px-5 py-4">
                        <div>
                          <p className="text-sm font-semibold text-ink">Notifications</p>
                          <p className="text-xs text-muted">{unreadCount} unread updates</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleMarkAllNotificationsRead()}
                          disabled={unreadCount === 0 || markAllNotificationsReadMutation.isPending}
                          className="text-xs font-semibold uppercase tracking-[0.08em] text-accent transition hover:text-primary disabled:cursor-not-allowed disabled:text-slate-400"
                        >
                          Mark all as read
                        </button>
                      </div>

                      <div className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
                        {notificationsQuery.isError ? (
                          <div className="px-5 py-8 text-center text-sm text-muted">
                            Notifications could not be loaded right now.
                          </div>
                        ) : notifications.length === 0 ? (
                          <div className="px-5 py-8 text-center text-sm text-muted">
                            No notifications yet.
                          </div>
                        ) : (
                          notifications.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => void handleNotificationClick(item.id, item.path)}
                              className="block w-full px-5 py-4 text-left transition hover:bg-[rgba(0,200,151,0.08)]"
                            >
                              <div className="flex items-start gap-3">
                                <span
                                  className={`mt-1 h-2.5 w-2.5 rounded-full ${
                                    item.isRead ? "bg-slate-300" : "bg-accent"
                                  }`}
                                />
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-ink">{item.title}</p>
                                  <p className="mt-1 text-sm leading-6 text-muted">{item.body}</p>
                                  <p className="mt-2 text-xs text-muted">
                                    {formatDistanceToNow(new Date(item.createdAt), {
                                      addSuffix: true
                                    })}
                                  </p>
                                </div>
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="relative" ref={profileRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen((current) => !current);
                      setNotificationsOpen(false);
                    }}
                    className="flex items-center gap-3 rounded-full border border-[rgba(15,42,71,0.08)] bg-white px-2 py-1.5 transition hover:border-accent"
                    aria-label="Open account menu"
                    aria-expanded={profileOpen}
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
                      {initials || "BB"}
                    </span>
                    <span className="hidden text-left sm:block">
                      <span className="block text-sm font-semibold text-ink">{displayName}</span>
                      <span className="block text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                        {workspaceRole ? getRoleLabel(workspaceRole) : "Member"}
                      </span>
                    </span>
                    <ChevronDown className="hidden h-4 w-4 text-muted sm:block" />
                  </button>

                  {profileOpen ? (
                    <div className="absolute right-0 z-20 mt-3 w-60 overflow-hidden rounded-[24px] border border-[rgba(15,42,71,0.08)] bg-white shadow-card-hover">
                      <div className="border-b border-[rgba(15,42,71,0.08)] px-4 py-4">
                        <p className="text-sm font-semibold text-ink">{displayName}</p>
                        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                          {workspaceRole ? getRoleLabel(workspaceRole) : "Member workspace"}
                        </p>
                      </div>

                      <div className="p-2">
                        <NavLink
                          to={profileAndSettingsPath}
                          className={({ isActive }) => navLinkClassName({ isActive })}
                        >
                          <UserCog className="h-4 w-4" />
                          <span>Profile &amp; Settings</span>
                        </NavLink>

                        <button
                          type="button"
                          onClick={() => {
                            setProfileOpen(false);
                            handleSwitchWorkspace();
                          }}
                          className="mt-1 flex w-full items-center gap-3 rounded-[16px] px-4 py-3 text-left text-sm font-semibold text-muted transition hover:bg-[rgba(15,42,71,0.04)] hover:text-primary"
                        >
                          <ArrowLeftRight className="h-4 w-4" />
                          <span>Switch Workspace</span>
                        </button>
                      </div>

                      <div className="border-t border-[rgba(15,42,71,0.08)] p-2">
                        <button
                          type="button"
                          onClick={() => {
                            setProfileOpen(false);
                            void handleLogout();
                          }}
                          className="flex w-full items-center gap-3 rounded-[16px] px-4 py-3 text-left text-sm font-semibold text-danger transition hover:bg-red-50"
                        >
                          <LogOut className="h-4 w-4" />
                          <span>Log Out</span>
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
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
