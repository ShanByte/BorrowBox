import { Router } from "express";

import adminDashboardRoutes from "./admin.dashboard.routes";
import adminOrdersRoutes from "./admin.orders.routes";
import adminPaymentsRoutes from "./admin.payments.routes";
import adminUserRoutes from "./admin.user.routes";
import adminDeliveryRoutes from "./admin.delivery.routes";
import adminNotificationRoutes from "./admin.notification.routes";
import adminSettingsRoutes from "./admin.settings.routes";
import adminSubscriptionRoutes from "./admin.subscription.routes";
import accountRoutes from "./account.routes";
import authRoutes from "./auth.routes";
import memberNotificationRoutes from "./member.notification.routes";
import memberRoutes from "./member.routes";
import orderRoutes from "./order.routes";
import paymentRoutes from "./payment.routes";
import renterRoutes from "./renter.routes";
import toolRoutes from "./tool.routes";

const router = Router();

router.use(authRoutes);
router.use(accountRoutes);
router.use(adminDashboardRoutes);
router.use(adminOrdersRoutes);
router.use(adminPaymentsRoutes);
router.use(adminDeliveryRoutes);
router.use(adminSubscriptionRoutes);
router.use(adminSettingsRoutes);
router.use(adminNotificationRoutes);
router.use(adminUserRoutes);
router.use(memberNotificationRoutes);
router.use(memberRoutes);
router.use(renterRoutes);
router.use(toolRoutes);
router.use(orderRoutes);
router.use(paymentRoutes);

export default router;
