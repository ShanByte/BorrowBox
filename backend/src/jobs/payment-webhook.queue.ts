import { Queue, Worker } from "bullmq";

import { logError, logger } from "../utils/logger";
import { processWebhook } from "../services/payment.service";

const PAYMENT_WEBHOOK_QUEUE = "payment-webhooks";

type PaymentWebhookJob = {
  rawBodyBase64: string;
  signature: string;
  ipAddress?: string;
  userAgent?: string;
};

let paymentWebhookQueue: Queue<PaymentWebhookJob> | null = null;
let paymentWebhookWorker: Worker<PaymentWebhookJob> | null = null;

function getRedisUrl(): string {
  return process.env.REDIS_URL || "redis://localhost:6379";
}

function getBullConnectionOptions() {
  const redisUrl = new URL(getRedisUrl());
  const db = redisUrl.pathname.length > 1 ? Number(redisUrl.pathname.slice(1)) : undefined;

  return {
    host: redisUrl.hostname,
    port: Number(redisUrl.port || 6379),
    ...(redisUrl.username ? { username: decodeURIComponent(redisUrl.username) } : {}),
    ...(redisUrl.password ? { password: decodeURIComponent(redisUrl.password) } : {}),
    ...(db !== undefined && Number.isFinite(db) ? { db } : {}),
    ...(redisUrl.protocol === "rediss:" ? { tls: {} } : {}),
    maxRetriesPerRequest: null
  };
}

function ensureQueue() {
  if (!paymentWebhookQueue) {
    paymentWebhookQueue = new Queue<PaymentWebhookJob>(PAYMENT_WEBHOOK_QUEUE, {
      connection: getBullConnectionOptions()
    });
  }

  return paymentWebhookQueue!;
}

export async function enqueuePaymentWebhook(job: PaymentWebhookJob): Promise<void> {
  const queue = ensureQueue();

  await queue.add("process", job, {
    attempts: 3,
    removeOnComplete: 100,
    removeOnFail: 100,
    backoff: {
      type: "exponential",
      delay: 1000
    }
  });
}

export function initPaymentWebhookWorker(): void {
  if (paymentWebhookWorker) {
    return;
  }

  ensureQueue();
  paymentWebhookWorker = new Worker<PaymentWebhookJob>(
    PAYMENT_WEBHOOK_QUEUE,
    async (job) => {
      await processWebhook(
        Buffer.from(job.data.rawBodyBase64, "base64"),
        job.data.signature,
        job.data.ipAddress,
        job.data.userAgent
      );
    },
    {
      connection: getBullConnectionOptions()
    }
  );

  paymentWebhookWorker.on("failed", (job, error) => {
    logError("Payment webhook job failed", error, {
      jobId: job?.id
    });
  });

  paymentWebhookWorker.on("error", (error) => {
    logError("Payment webhook worker error", error);
  });

  logger.info("Payment webhook worker initialized");
}

export async function shutdownPaymentWebhookWorker(): Promise<void> {
  await paymentWebhookWorker?.close();
  paymentWebhookWorker = null;
  await paymentWebhookQueue?.close();
  paymentWebhookQueue = null;
}
