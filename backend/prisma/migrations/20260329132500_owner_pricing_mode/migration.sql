-- CreateEnum
CREATE TYPE "PricingMode" AS ENUM ('DAILY', 'HOURLY', 'SLOT_BASED');

-- AlterTable
ALTER TABLE "Tool"
ADD COLUMN     "pricingMode" "PricingMode" NOT NULL DEFAULT 'DAILY',
ADD COLUMN     "slotLabel" TEXT;
