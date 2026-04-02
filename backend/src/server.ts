import dotenv from "dotenv";
import { createServer, type Server } from "http";
import path from "path";

import { initPaymentWebhookWorker, shutdownPaymentWebhookWorker } from "./jobs/payment-webhook.queue";
import { getFrontendUrls } from "./utils/frontend-url";
import { startKeepAlive } from "./utils/keep-alive";
import { logError, logger } from "./utils/logger";
import { initSocketServer } from "./utils/socket";

const envPath = path.resolve(process.cwd(), ".env");
const envResult = dotenv.config({ path: envPath });

const isMissingEnvFile =
  envResult.error &&
  typeof envResult.error === "object" &&
  "code" in envResult.error &&
  envResult.error.code === "ENOENT";

if (envResult.error && !isMissingEnvFile) {
  throw new Error(`Failed to load .env from ${envPath}`);
}

function isMissingOrPlaceholder(value: string | undefined): boolean {
  return !value || value === "REPLACE_ME";
}

function isErrnoException(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error;
}

function listen(server: Server, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const handleError = (error: Error) => {
      server.off("listening", handleListening);
      reject(error);
    };

    const handleListening = () => {
      server.off("error", handleError);
      resolve();
    };

    server.once("error", handleError);
    server.once("listening", handleListening);
    server.listen(port);
  });
}

async function bootstrap(): Promise<void> {
  const requiredEnvVars = ["DATABASE_URL", "JWT_SECRET", "JWT_REFRESH_SECRET"] as const;
  for (const envName of requiredEnvVars) {
    if (isMissingOrPlaceholder(process.env[envName])) {
      throw new Error(`${envName} is not configured`);
    }
  }

  for (const frontendUrl of getFrontendUrls()) {
    try {
      new URL(frontendUrl);
    } catch {
      throw new Error("FRONTEND_URL must contain valid comma-separated URL values");
    }
  }

  const { default: app } = await import("./app");
  const port = Number(process.env.PORT || 3000);
  const server = createServer(app);

  await listen(server, port);

  logger.info("Backend server started", {
    port,
    url: process.env.RENDER_EXTERNAL_URL ?? `http://localhost:${port}`
  });

  initSocketServer(server);
  await initPaymentWebhookWorker();
  const stopKeepAlive = startKeepAlive();

  const shutdown = () => {
    server.close(async () => {
      try {
        stopKeepAlive();
        await shutdownPaymentWebhookWorker();
      } catch (error) {
        logError("Failed to stop background workers cleanly", error);
      }
      process.exit(0);
    });
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

bootstrap().catch((error: unknown) => {
  if (isErrnoException(error) && error.code === "EADDRINUSE") {
    logError("Failed to start server: port already in use", error, {
      port: Number(process.env.PORT || 3000)
    });
    process.exit(1);
    return;
  }

  logError("Failed to start server", error);
  process.exit(1);
});
