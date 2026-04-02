import { logger } from "./logger";

const MIN_INTERVAL_MINUTES = 5;
const DEFAULT_INTERVAL_MINUTES = 14;

function isEnabled(): boolean {
  return process.env.KEEP_ALIVE_ENABLED === "true";
}

function getTargetUrl(): string | null {
  const target = process.env.KEEP_ALIVE_URL ?? process.env.RENDER_EXTERNAL_URL;

  if (!target) {
    return null;
  }

  try {
    const url = new URL(target);
    return url.toString().replace(/\/+$/, "");
  } catch {
    logger.warn("Keep-alive URL is invalid", {
      keepAliveUrl: target
    });
    return null;
  }
}

function getIntervalMs(): number {
  const configuredMinutes = Number(
    process.env.KEEP_ALIVE_INTERVAL_MINUTES ?? DEFAULT_INTERVAL_MINUTES
  );
  const intervalMinutes =
    Number.isFinite(configuredMinutes) && configuredMinutes >= MIN_INTERVAL_MINUTES
      ? configuredMinutes
      : DEFAULT_INTERVAL_MINUTES;

  return intervalMinutes * 60 * 1000;
}

export function startKeepAlive(): () => void {
  if (!isEnabled()) {
    return () => undefined;
  }

  const baseUrl = getTargetUrl();
  if (!baseUrl) {
    return () => undefined;
  }

  const pingUrl = `${baseUrl}/ping`;
  const intervalMs = getIntervalMs();

  const ping = async () => {
    try {
      const response = await fetch(pingUrl, {
        method: "GET",
        headers: {
          "x-borrowbox-keepalive": "1"
        }
      });

      logger.info("Keep-alive ping completed", {
        pingUrl,
        ok: response.ok,
        status: response.status
      });
    } catch (error) {
      logger.warn("Keep-alive ping failed", {
        pingUrl,
        errorMessage: error instanceof Error ? error.message : String(error)
      });
    }
  };

  const warmupTimer = setTimeout(() => {
    void ping();
  }, 15_000);
  const interval = setInterval(() => {
    void ping();
  }, intervalMs);

  logger.info("Keep-alive scheduler started", {
    pingUrl,
    intervalMinutes: intervalMs / 60000
  });

  return () => {
    clearTimeout(warmupTimer);
    clearInterval(interval);
  };
}
