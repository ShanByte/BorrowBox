-- AlterTable
ALTER TABLE "User"
ADD COLUMN     "isDeliveryOnline" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "deliveryVehicleLabel" TEXT,
ADD COLUMN     "deliveryCoverageKm" INTEGER NOT NULL DEFAULT 15,
ADD COLUMN     "deliveryCurrentLat" DECIMAL,
ADD COLUMN     "deliveryCurrentLng" DECIMAL,
ADD COLUMN     "deliveryLastSeenAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "DeliveryJob"
ADD COLUMN     "proofVideoReturnUrl" TEXT,
ADD COLUMN     "handoffOtpCode" TEXT,
ADD COLUMN     "handoffOtpHash" TEXT,
ADD COLUMN     "handoffOtpExpiresAt" TIMESTAMP(3),
ADD COLUMN     "returnOtpCode" TEXT,
ADD COLUMN     "returnOtpHash" TEXT,
ADD COLUMN     "returnOtpExpiresAt" TIMESTAMP(3);
