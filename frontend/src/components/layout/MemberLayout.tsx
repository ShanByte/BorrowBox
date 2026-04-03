import {
  ArrowLeftRight,
  BadgeCheck,
  Bell,
  ClipboardList,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  PackagePlus,
  PlusCircle,
  Search,
  Star,
  Truck,
  UserCog,
  Wallet
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import { Logo } from "../Logo";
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
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const clearUser = useAuthStore((state) => state.clearUser);
  const [isAddRoleDrawerOpen, setIsAddRoleDrawerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const workspaceRole = getMemberWorkspaceRole(user, activeRole);
  const availableRoles = getAvailableWorkspaceRoles(user);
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
                        <NavLink to={profileAndSettingsPath} className={navLinkClassName}>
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
