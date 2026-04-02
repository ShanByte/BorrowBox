import { Request, Response } from "express";

import {
  deductDeposit as deductDepositService,
  getTransactions as getTransactionsService,
  initiatePayment as initiatePaymentService,
  initiateSubscriptionPayment as initiateSubscriptionPaymentService,
  initiateRefund as initiateRefundService,
  processWebhook,
  releaseDeposit as releaseDepositService,
  validateWebhookSignature,
  verifyPayment as verifyPaymentService
} from "../services/payment.service";
import { handleControllerError, ServiceError } from "../utils/service-error";
import { enqueuePaymentWebhook } from "../jobs/payment-webhook.queue";
import { logError } from "../utils/logger";

function getActor(req: Request) {
  if (!req.user) {
    throw new ServiceError(401, "Unauthorized");
  }

  return {
    id: req.user.id,
    roles: req.user.roles
  };
}

export async function initiatePayment(req: Request, res: Response): Promise<void> {
  try {
    const result = await initiatePaymentService(
      getActor(req),
      req.body,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function initiateSubscriptionPayment(req: Request, res: Response): Promise<void> {
  try {
    const result = await initiateSubscriptionPaymentService(
      getActor(req),
      req.body,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function verifyPayment(req: Request, res: Response): Promise<void> {
  try {
    const result = await verifyPaymentService(
      getActor(req),
      req.body,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function webhookHandler(req: Request, res: Response): Promise<void> {
  try {
    const signature = req.get("x-razorpay-signature") ?? undefined;
    const rawPayload = validateWebhookSignature(req.body as Buffer | string, signature);

    try {
      await enqueuePaymentWebhook({
        rawBodyBase64: rawPayload.toString("base64"),
        signature: signature!,
        ipAddress: req.ip,
        userAgent: req.get("user-agent") ?? undefined
      });
    } catch (error) {
      logError("Failed to enqueue payment webhook; falling back to async local processing", error, {
        requestId: req.requestId
      });
      setImmediate(() => {
        void processWebhook(
          rawPayload,
          signature,
          req.ip,
          req.get("user-agent") ?? undefined
        ).catch((processingError) => {
          logError("Local fallback payment webhook processing failed", processingError, {
            requestId: req.requestId
          });
        });
      });
    }

    res.status(200).json({ received: true, queued: true });
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function initiateRefund(req: Request, res: Response): Promise<void> {
  try {
    const result = await initiateRefundService(
      getActor(req),
      req.body,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function releaseDeposit(req: Request, res: Response): Promise<void> {
  try {
    const result = await releaseDepositService(
      getActor(req),
      req.body,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function deductDeposit(req: Request, res: Response): Promise<void> {
  try {
    const result = await deductDepositService(
      getActor(req),
      req.body,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getTransactions(req: Request, res: Response): Promise<void> {
  try {
    const result = await getTransactionsService(getActor(req), req.query);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}
