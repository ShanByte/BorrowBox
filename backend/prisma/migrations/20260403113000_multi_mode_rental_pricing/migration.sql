ALTER TABLE "Tool"
ADD COLUMN "dayPricingEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "hourlyPricingEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "slotPricingEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "dayRate" DECIMAL(65,30),
ADD COLUMN "hourlyRate" DECIMAL(65,30),
ADD COLUMN "slotRate" DECIMAL(65,30);

UPDATE "Tool"
SET
  "dayRate" = COALESCE("dayRate", "priceDaily"),
  "hourlyRate" = COALESCE("hourlyRate", "priceHourly"),
  "slotRate" = CASE
    WHEN "pricingMode" = 'SLOT_BASED' THEN COALESCE("slotRate", "priceHourly", "priceDaily")
    ELSE "slotRate"
  END,
  "dayPricingEnabled" = CASE
    WHEN "pricingMode" = 'DAILY' THEN true
    ELSE COALESCE("dayRate", "priceDaily") IS NOT NULL
  END,
  "hourlyPricingEnabled" = CASE
    WHEN "pricingMode" = 'HOURLY' THEN true
    ELSE COALESCE("hourlyRate", "priceHourly") IS NOT NULL
  END,
  "slotPricingEnabled" = CASE
    WHEN "pricingMode" = 'SLOT_BASED' THEN true
    ELSE false
  END;

ALTER TABLE "Order"
ADD COLUMN "pricingMode" "PricingMode" NOT NULL DEFAULT 'DAILY',
ADD COLUMN "slotKey" TEXT,
ADD COLUMN "slotLabelSnapshot" TEXT;
