import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import {
  Bell,
  CreditCard,
  RefreshCcw,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  Truck
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import {
  getAdminNotifications,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
  type AdminNotificationItem,
  type AdminNotificationsResponse,
  type NotificationCategory
} from "../../services/notificationAdmin.service";
import { getAdminSocket } from "../../services/socket";
import { cn } from "../../utils/adminUi";

const CATEGORY_TABS: Array<{ key: "all" | NotificationCategory; label: string }> = [
  { key: "all", label: "All" },
  { key: "KYC", label: "KYC" },
  { key: "BOOKING", label: "Bookings" },
  { key: "PAYMENT", label: "Payments" },
  { key: "DELIVERY", label: "Delivery" },
  { key: "SYSTEM", label: "System" }
];

function getNotificationIcon(type: NotificationCategory) {
  switch (type) {
    case "KYC":
      return ShieldCheck;
    case "BOOKING":
      return ShoppingBag;
    case "PAYMENT":
      return CreditCard;
    case "DELIVERY":
      return Truck;
    case "SYSTEM":
    default:
      return Settings2;
  }
}

function appendNotificationToCache(
  current: AdminNotificationsResponse | undefined,
  nextItem: AdminNotificationItem,
  activeFilter: "all" | NotificationCategory
) {
  if (!current) {
    return current;
  }

  const matchesFilter = activeFilter === "all" || nextItem.type === activeFilter;
  return {
    ...current,
    unreadCount: current.unreadCount + 1,
    total: current.total + (matchesFilter ? 1 : 0),
    items: matchesFilter
      ? [nextItem, ...current.items.filter((item) => item.id !== nextItem.id)].slice(0, current.limit)
      : current.items
  };
}

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [category, setCategory] = useState<"all" | NotificationCategory>("all");
  const [page, setPage] = useState(1);

  const notificationsQuery = useQuery({
    queryKey: ["admin", "notifications", { category, page }],
    queryFn: () =>
      getAdminNotifications({
        type: category === "all" ? undefined : category,
        page,
        limit: 15
      })
  });

  const markReadMutation = useMutation({
    mutationFn: markAdminNotificationRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
    }
  });

  const markAllReadMutation = useMutation({
    mutationFn: markAllAdminNotificationsRead,
    onSuccess: () => {
      toast.success("All notifications marked as read");
      void queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
    },
    onError: () => {
      toast.error("Failed to mark notifications as read");
    }
  });

  useEffect(() => {
    const socket = getAdminSocket();
    const queryKey = ["admin", "notifications", { category, page }] as const;
    const handleNotification = (notification: AdminNotificationItem) => {
      if (page === 1) {
        queryClient.setQueryData<AdminNotificationsResponse | undefined>(queryKey, (current) =>
          appendNotificationToCache(current, notification, category)
        );
      }

      void queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
    };

    socket.connect();
    socket.on("notification:new", handleNotification);

    return () => {
      socket.off("notification:new", handleNotification);
    };
  }, [category, page, queryClient]);

  const notifications = notificationsQuery.data?.items ?? [];

  const openNotification = async (notification: AdminNotificationItem) => {
    if (!notification.isRead) {
      try {
        await markReadMutation.mutateAsync(notification.id);
      } catch {
        toast.error("Could not mark notification as read");
      }
    }

    navigate(notification.path || "/notifications");
  };

  return (
    <section className="py-6">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Inbox
        </p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">Notifications</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Review KYC, booking, payment, delivery, and system events in one place.
        </p>
      </div>

      <div className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2 rounded-2xl bg-gray-100 p-1 dark:bg-gray-800">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setCategory(tab.key);
                  setPage(1);
                }}
                className={cn(
                  "rounded-2xl px-4 py-2 text-sm font-medium transition",
                  category === tab.key
                    ? "bg-primary text-white"
                    : "text-gray-600 hover:bg-white dark:text-gray-300 dark:hover:bg-gray-700"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => markAllReadMutation.mutate()}
            disabled={markAllReadMutation.isPending}
            className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <RefreshCcw className="h-4 w-4" />
            Mark all as read
          </button>
        </div>

        <div className="mt-6 space-y-3">
          {notificationsQuery.isPending ? (
            Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="h-24 animate-pulse rounded-3xl bg-gray-100 dark:bg-gray-800" />
            ))
          ) : notifications.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-gray-200 px-4 py-14 text-center dark:border-gray-700">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300">
                <Bell className="h-6 w-6" />
              </div>
              <p className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
                No notifications yet
              </p>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                New updates will appear here in real time.
              </p>
            </div>
          ) : (
            notifications.map((notification) => {
              const Icon = getNotificationIcon(notification.type);

              return (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => void openNotification(notification)}
                  className={cn(
                    "w-full rounded-3xl border px-5 py-4 text-left transition hover:border-primary hover:bg-blue-50/50 dark:hover:bg-blue-500/10",
                    notification.isRead
                      ? "border-gray-200 dark:border-gray-800"
                      : "border-blue-200 border-l-4 border-l-primary dark:border-blue-500/20"
                  )}
                >
                  <div className="flex items-start gap-4">
                    <div className="rounded-2xl bg-blue-50 p-3 text-primary dark:bg-blue-500/10 dark:text-blue-300">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-gray-900 dark:text-white">
                            {notification.title}
                          </p>
                          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                            {notification.body}
                          </p>
                        </div>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="mt-5 flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Page {notificationsQuery.data?.page ?? 1} of {notificationsQuery.data?.totalPages ?? 1}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(current - 1, 1))}
              disabled={page === 1 || notificationsQuery.isPending}
              className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() =>
                setPage((current) =>
                  Math.min(current + 1, notificationsQuery.data?.totalPages ?? current)
                )
              }
              disabled={
                page >= (notificationsQuery.data?.totalPages ?? 1) || notificationsQuery.isPending
              }
              className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
