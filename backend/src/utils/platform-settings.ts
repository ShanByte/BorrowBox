import { prisma } from "./prisma";

const SETTINGS_CACHE_TTL_MS = 60_000;
let cachedSettings: { data: PlatformSettings; expiry: number } | null = null;

export const platformSettingDefaults = {
  platformFeeRenter: 15,
  platformFeeOwner: 15,
  kycRequired: true,
  maintenanceMode: false,
  deliveryBaseCharge: 50,
  deliveryBaseDistanceKm: 7,
  deliveryPerKmRate: 8
} as const;

export type PlatformSettings = typeof platformSettingDefaults;
export type PlatformSettingKey = keyof PlatformSettings;

export type PlatformSettingMeta<K extends PlatformSettingKey = PlatformSettingKey> = {
  key: K;
  value: PlatformSettings[K];
  updatedAt: string | null;
  updatedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
};

const platformSettingKeys = Object.keys(platformSettingDefaults) as PlatformSettingKey[];

function coercePlatformSettingValue<K extends PlatformSettingKey>(
  key: K,
  value: unknown
): PlatformSettings[K] {
  if (typeof platformSettingDefaults[key] === "boolean") {
    return Boolean(value) as PlatformSettings[K];
  }

  const numericValue = Number(value);
  return (Number.isFinite(numericValue) ? numericValue : platformSettingDefaults[key]) as PlatformSettings[K];
}

export async function getPlatformSettingsSnapshot(): Promise<Record<PlatformSettingKey, PlatformSettingMeta>> {
  const settings = await prisma.platformSetting.findMany({
    where: {
      key: {
        in: platformSettingKeys
      }
    },
    include: {
      updatedBy: {
        select: {
          id: true,
          name: true,
          email: true
        }
      }
    }
  });

  const snapshot = Object.fromEntries(
    platformSettingKeys.map((key) => [
      key,
      {
        key,
        value: platformSettingDefaults[key],
        updatedAt: null,
        updatedBy: null
      }
    ])
  ) as Record<PlatformSettingKey, PlatformSettingMeta>;

  const settingsByKey = new Map(
    settings.map((setting) => [setting.key as PlatformSettingKey, setting])
  );

  for (const key of platformSettingKeys) {
    const setting = settingsByKey.get(key);
    if (!setting) {
      continue;
    }

    snapshot[key] = {
      key,
      value: coercePlatformSettingValue(key, setting.value),
      updatedAt: setting.updatedAt.toISOString(),
      updatedBy: setting.updatedBy
    };
  }

  return snapshot;
}

export async function getEffectivePlatformSettings(): Promise<PlatformSettings> {
  if (cachedSettings && Date.now() < cachedSettings.expiry) {
    return cachedSettings.data;
  }

  const snapshot = await getPlatformSettingsSnapshot();

  const data = Object.fromEntries(
    platformSettingKeys.map((key) => [key, snapshot[key].value])
  ) as PlatformSettings;

  cachedSettings = { data, expiry: Date.now() + SETTINGS_CACHE_TTL_MS };
  return data;
}

export function invalidatePlatformSettingsCache(): void {
  cachedSettings = null;
}

export function getPlatformSettingKeys(): PlatformSettingKey[] {
  return [...platformSettingKeys];
}
