-- CreateTable
CREATE TABLE "PlatformSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlatformSetting_pkey" PRIMARY KEY ("key")
);

-- Backfill any existing setting values that were previously stored only in AuditLog.
INSERT INTO "PlatformSetting" ("key", "value", "updatedById", "createdAt", "updatedAt")
SELECT defaults."key",
       latest."valueJson",
       latest."actorId",
       latest."createdAt",
       latest."createdAt"
FROM (
  VALUES
    ('platformFeeRenter'),
    ('platformFeeOwner'),
    ('kycRequired'),
    ('maintenanceMode'),
    ('deliveryBaseCharge'),
    ('deliveryBaseDistanceKm'),
    ('deliveryPerKmRate')
) AS defaults("key")
LEFT JOIN LATERAL (
  SELECT
    "actorId",
    "createdAt",
    "newValue"->'value' AS "valueJson"
  FROM "AuditLog"
  WHERE "resourceType" = 'PLATFORM_SETTING'
    AND "resourceId" = defaults."key"
    AND "newValue" ? 'value'
  ORDER BY "createdAt" DESC
  LIMIT 1
) AS latest ON TRUE
WHERE latest."valueJson" IS NOT NULL;

-- AddForeignKey
ALTER TABLE "PlatformSetting"
ADD CONSTRAINT "PlatformSetting_updatedById_fkey"
FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
