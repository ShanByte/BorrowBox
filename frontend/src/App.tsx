import { Suspense, lazy, useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";

import { ProtectedRoute } from "./components/ProtectedRoute";
import { AdminLayout } from "./components/layout/AdminLayout";
import { MemberLayout } from "./components/layout/MemberLayout";
import { MemberRouteScope } from "./components/member/MemberRouteScope";
import { PublicLayout } from "./components/public/PublicLayout";
import { Skeleton } from "./components/ui/Skeleton";
import { getCurrentUser } from "./services/auth.service";
import { useAuthStore } from "./store/authStore";
import { MEMBER_ROLES } from "./utils/authNavigation";

const queryClient = new QueryClient();
const LandingPage = lazy(() =>
  import("./pages/public/LandingPage").then((module) => ({ default: module.LandingPage }))
);
const TermsPage = lazy(() =>
  import("./pages/public/TermsPage").then((module) => ({ default: module.TermsPage }))
);
const PrivacyPage = lazy(() =>
  import("./pages/public/PrivacyPage").then((module) => ({ default: module.PrivacyPage }))
);
const BrowseToolsPage = lazy(() =>
  import("./pages/public/BrowseToolsPage").then((module) => ({
    default: module.BrowseToolsPage
  }))
);
const ToolDetailPage = lazy(() =>
  import("./pages/public/ToolDetailPage").then((module) => ({
    default: module.ToolDetailPage
  }))
);
const LoginPage = lazy(() =>
  import("./pages/auth/LoginPage").then((module) => ({ default: module.LoginPage }))
);
const ForgotPasswordPage = lazy(() =>
  import("./pages/auth/ForgotPasswordPage").then((module) => ({
    default: module.ForgotPasswordPage
  }))
);
const RegisterPage = lazy(() =>
  import("./pages/auth/RegisterPage").then((module) => ({ default: module.RegisterPage }))
);
const ChooseWorkspacePage = lazy(() =>
  import("./pages/auth/ChooseWorkspacePage").then((module) => ({
    default: module.ChooseWorkspacePage
  }))
);
const VerifyAccountPage = lazy(() =>
  import("./pages/auth/VerifyAccountPage").then((module) => ({
    default: module.VerifyAccountPage
  }))
);
const ResetPasswordPage = lazy(() =>
  import("./pages/auth/ResetPasswordPage").then((module) => ({
    default: module.ResetPasswordPage
  }))
);
const MemberDashboardPage = lazy(() =>
  import("./pages/member/MemberDashboardPage").then((module) => ({
    default: module.MemberDashboardPage
  }))
);
const RenterHomePage = lazy(() =>
  import("./pages/member/RenterHomePage").then((module) => ({
    default: module.RenterHomePage
  }))
);
const BookToolPage = lazy(() =>
  import("./pages/member/BookToolPage").then((module) => ({
    default: module.BookToolPage
  }))
);
const RenterOrdersPage = lazy(() =>
  import("./pages/member/RenterOrdersPage").then((module) => ({
    default: module.RenterOrdersPage
  }))
);
const RenterOrderDetailPage = lazy(() =>
  import("./pages/member/RenterOrderDetailPage").then((module) => ({
    default: module.RenterOrderDetailPage
  }))
);
const RenterReviewPage = lazy(() =>
  import("./pages/member/RenterReviewPage").then((module) => ({
    default: module.RenterReviewPage
  }))
);
const RenterProfilePage = lazy(() =>
  import("./pages/member/RenterProfilePage").then((module) => ({
    default: module.RenterProfilePage
  }))
);
const RenterSubscriptionPage = lazy(() =>
  import("./pages/member/RenterSubscriptionPage").then((module) => ({
    default: module.RenterSubscriptionPage
  }))
);
const MemberSubscriptionPage = lazy(() =>
  import("./pages/member/MemberSubscriptionPage").then((module) => ({
    default: module.MemberSubscriptionPage
  }))
);
const OwnerDashboardPage = lazy(() =>
  import("./pages/member/OwnerDashboardPage").then((module) => ({
    default: module.OwnerDashboardPage
  }))
);
const OwnerAddToolPage = lazy(() =>
  import("./pages/member/OwnerAddToolPage").then((module) => ({
    default: module.OwnerAddToolPage
  }))
);
const OwnerListingsPage = lazy(() =>
  import("./pages/member/OwnerListingsPage").then((module) => ({
    default: module.OwnerListingsPage
  }))
);
const OwnerRequestsPage = lazy(() =>
  import("./pages/member/OwnerRequestsPage").then((module) => ({
    default: module.OwnerRequestsPage
  }))
);
const OwnerEarningsPage = lazy(() =>
  import("./pages/member/OwnerEarningsPage").then((module) => ({
    default: module.OwnerEarningsPage
  }))
);
const DeliveryDashboardPage = lazy(() =>
  import("./pages/member/DeliveryDashboardPage").then((module) => ({
    default: module.DeliveryDashboardPage
  }))
);
const DeliveryJobPage = lazy(() =>
  import("./pages/member/DeliveryJobPage").then((module) => ({
    default: module.DeliveryJobPage
  }))
);
const DeliveryHistoryPage = lazy(() =>
  import("./pages/member/DeliveryHistoryPage").then((module) => ({
    default: module.DeliveryHistoryPage
  }))
);
const DeliveryEarningsPage = lazy(() =>
  import("./pages/member/DeliveryEarningsPage").then((module) => ({
    default: module.DeliveryEarningsPage
  }))
);
const DeliveryProfilePage = lazy(() =>
  import("./pages/member/DeliveryProfilePage").then((module) => ({
    default: module.DeliveryProfilePage
  }))
);
const MemberOrdersPage = lazy(() =>
  import("./pages/member/MemberOrdersPage").then((module) => ({
    default: module.MemberOrdersPage
  }))
);
const RenterBrowsePage = lazy(() =>
  import("./pages/member/RenterBrowsePage").then((module) => ({
    default: module.RenterBrowsePage
  }))
);
const KycPage = lazy(() =>
  import("./pages/member/KycPage").then((module) => ({
    default: module.KycPage
  }))
);
const DashboardPage = lazy(() =>
  import("./pages/dashboard/DashboardPage").then((module) => ({
    default: module.DashboardPage
  }))
);
const UsersPage = lazy(() =>
  import("./pages/users/UsersPage").then((module) => ({ default: module.UsersPage }))
);
const AdminKycPage = lazy(() =>
  import("./pages/kyc/AdminKycPage").then((module) => ({ default: module.AdminKycPage }))
);
const ToolsPage = lazy(() =>
  import("./pages/tools/ToolsPage").then((module) => ({ default: module.ToolsPage }))
);
const OrdersPage = lazy(() =>
  import("./pages/orders/OrdersPage").then((module) => ({ default: module.OrdersPage }))
);
const OrderDetailPage = lazy(() =>
  import("./pages/orders/OrderDetailPage").then((module) => ({
    default: module.OrderDetailPage
  }))
);
const PaymentsPage = lazy(() =>
  import("./pages/payments/PaymentsPage").then((module) => ({
    default: module.PaymentsPage
  }))
);
const OwnerPayoutsPage = lazy(() =>
  import("./pages/payouts/OwnerPayoutsPage").then((module) => ({
    default: module.OwnerPayoutsPage
  }))
);
const DeliveryPage = lazy(() =>
  import("./pages/delivery/DeliveryPage").then((module) => ({ default: module.DeliveryPage }))
);
const SubscriptionsPage = lazy(() =>
  import("./pages/subscriptions/SubscriptionsPage").then((module) => ({
    default: module.SubscriptionsPage
  }))
);
const ReportsPage = lazy(() =>
  import("./pages/reports/ReportsPage").then((module) => ({ default: module.ReportsPage }))
);
const SettingsPage = lazy(() =>
  import("./pages/settings/SettingsPage").then((module) => ({ default: module.SettingsPage }))
);
const NotificationsPage = lazy(() =>
  import("./pages/notifications/NotificationsPage").then((module) => ({
    default: module.NotificationsPage
  }))
);
const AccountPage = lazy(() =>
  import("./pages/account/AccountPage").then((module) => ({ default: module.AccountPage }))
);
const NotFoundPage = lazy(() =>
  import("./pages/public/NotFoundPage").then((module) => ({ default: module.NotFoundPage }))
);

function RouteLoader() {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex items-center gap-4 rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
          <Skeleton className="h-12 w-12 rounded-2xl" />
          <div className="space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-56" />
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          <div className="space-y-4">
            <Skeleton className="h-40" />
            <Skeleton className="h-64" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-56" />
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-48" />
              <Skeleton className="h-48" />
            </div>
            <Skeleton className="h-72" />
          </div>
        </div>
      </div>
    </div>
  );
}

function AuthBootstrap() {
  const { user, isLoading, setUser, setLoading, clearUser } = useAuthStore();

  useEffect(() => {
    if (!isLoading) {
      return;
    }

    if (user) {
      setLoading(false);
      return;
    }

    const initAuth = async () => {
      const fetchedUser = await getCurrentUser();

      if (fetchedUser) {
        setUser(fetchedUser);
      } else {
        clearUser();
      }

      setLoading(false);
    };

    void initAuth();
  }, [clearUser, isLoading, setLoading, setUser, user]);

  return null;
}

function ScrollToTop() {
  const location = useLocation();

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const previousScrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";

    return () => {
      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [location.pathname, location.search]);

  return null;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter
        future={{
          v7_startTransition: true,
          v7_relativeSplatPath: true
        }}
      >
        <ScrollToTop />
        <AuthBootstrap />
        <Suspense fallback={<RouteLoader />}>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/tools" element={<BrowseToolsPage />} />
              <Route path="/tools/:id" element={<ToolDetailPage />} />
            </Route>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route
              path="/choose-workspace"
              element={
                <ProtectedRoute requiredRoles={["ADMIN", ...MEMBER_ROLES]}>
                  <ChooseWorkspacePage />
                </ProtectedRoute>
              }
            />
            <Route path="/verify-account" element={<VerifyAccountPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route
              path="/welcome"
              element={
                <ProtectedRoute requiredRoles={["ADMIN", ...MEMBER_ROLES]}>
                  <Navigate to="/choose-workspace" replace />
                </ProtectedRoute>
              }
            />
            <Route
              element={
                <ProtectedRoute requiredRoles={MEMBER_ROLES}>
                  <MemberLayout />
                </ProtectedRoute>
              }
            >
              <Route
                path="/home"
                element={
                  <ProtectedRoute requiredRole="RENTER">
                    <MemberRouteScope role="RENTER">
                      <RenterHomePage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/owner/dashboard"
                element={
                  <ProtectedRoute requiredRole="OWNER">
                    <MemberRouteScope role="OWNER">
                      <OwnerDashboardPage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/owner/add-tool"
                element={
                  <ProtectedRoute requiredRole="OWNER">
                    <MemberRouteScope role="OWNER">
                      <OwnerAddToolPage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/owner/listings"
                element={
                  <ProtectedRoute requiredRole="OWNER">
                    <MemberRouteScope role="OWNER">
                      <OwnerListingsPage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/owner/requests"
                element={
                  <ProtectedRoute requiredRole="OWNER">
                    <MemberRouteScope role="OWNER">
                      <OwnerRequestsPage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/owner/earnings"
                element={
                  <ProtectedRoute requiredRole="OWNER">
                    <MemberRouteScope role="OWNER">
                      <OwnerEarningsPage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/delivery/dashboard"
                element={
                  <ProtectedRoute requiredRole="DELIVERY_AGENT">
                    <MemberRouteScope role="DELIVERY_AGENT">
                      <DeliveryDashboardPage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/delivery/job/:id"
                element={
                  <ProtectedRoute requiredRole="DELIVERY_AGENT">
                    <MemberRouteScope role="DELIVERY_AGENT">
                      <DeliveryJobPage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/delivery/history"
                element={
                  <ProtectedRoute requiredRole="DELIVERY_AGENT">
                    <MemberRouteScope role="DELIVERY_AGENT">
                      <DeliveryHistoryPage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/delivery/earnings"
                element={
                  <ProtectedRoute requiredRole="DELIVERY_AGENT">
                    <MemberRouteScope role="DELIVERY_AGENT">
                      <DeliveryEarningsPage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/delivery/profile"
                element={
                  <ProtectedRoute requiredRole="DELIVERY_AGENT">
                    <MemberRouteScope role="DELIVERY_AGENT">
                      <DeliveryProfilePage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/book/:toolId"
                element={
                  <ProtectedRoute requiredRole="RENTER">
                    <MemberRouteScope role="RENTER">
                      <BookToolPage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/my-orders"
                element={
                  <ProtectedRoute requiredRole="RENTER">
                    <MemberRouteScope role="RENTER">
                      <RenterOrdersPage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/my-orders/:id"
                element={
                  <ProtectedRoute requiredRole="RENTER">
                    <MemberRouteScope role="RENTER">
                      <RenterOrderDetailPage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/review/:orderId"
                element={
                  <ProtectedRoute requiredRole="RENTER">
                    <MemberRouteScope role="RENTER">
                      <RenterReviewPage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute requiredRole="RENTER">
                    <MemberRouteScope role="RENTER">
                      <RenterProfilePage />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/subscription"
                element={
                  <ProtectedRoute requiredRoles={MEMBER_ROLES}>
                    <MemberRouteScope>
                      <Navigate to="/app/subscription" replace />
                    </MemberRouteScope>
                  </ProtectedRoute>
                }
              />
              <Route path="/app">
                <Route
                  index
                  element={
                    <MemberRouteScope>
                      <MemberDashboardPage />
                    </MemberRouteScope>
                  }
                />
                <Route
                  path="browse"
                  element={
                    <ProtectedRoute requiredRole="RENTER">
                      <MemberRouteScope role="RENTER">
                        <RenterBrowsePage />
                      </MemberRouteScope>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="tools"
                  element={
                    <ProtectedRoute requiredRole="OWNER">
                      <Navigate to="/owner/listings" replace />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="orders"
                  element={
                    <ProtectedRoute requiredRoles={["OWNER", "RENTER"]}>
                      <MemberOrdersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="deliveries"
                  element={
                    <ProtectedRoute requiredRole="DELIVERY_AGENT">
                      <Navigate to="/delivery/dashboard" replace />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="subscription"
                  element={
                    <MemberRouteScope>
                      <MemberSubscriptionPage />
                    </MemberRouteScope>
                  }
                />
                <Route
                  path="kyc"
                  element={
                    <ProtectedRoute requiredRoles={["OWNER", "RENTER"]}>
                      <KycPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="account" element={<AccountPage />} />
              </Route>
            </Route>

            <Route
              element={
                <ProtectedRoute requiredRole="ADMIN">
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/users" element={<UsersPage />} />
              <Route path="/admin/kyc" element={<AdminKycPage />} />
              <Route path="/admin/tools" element={<ToolsPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/orders/:id" element={<OrderDetailPage />} />
              <Route path="/payments" element={<PaymentsPage />} />
              <Route path="/admin/owner-payouts" element={<OwnerPayoutsPage />} />
              <Route path="/delivery" element={<DeliveryPage />} />
              <Route path="/subscriptions" element={<SubscriptionsPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/account" element={<AccountPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster position="top-right" />
    </QueryClientProvider>
  );
}

export default App;
