import { Request, Response } from "express";

import {
  createOrderChatMessage,
  fileOrderDispute,
  getOrderDispute,
  getOwnerReviewStatus,
  listOrderChatMessages,
  submitOwnerReview
} from "../services/order-engagement.service";
import { handleControllerError, ServiceError } from "../utils/service-error";

function getActor(req: Request) {
  if (!req.user) {
    throw new ServiceError(401, "Unauthorized");
  }

  return {
    id: req.user.id,
    roles: req.user.roles
  };
}

export async function listOrderChatMessagesHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await listOrderChatMessages(getActor(req), req.params.id);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function createOrderChatMessageHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await createOrderChatMessage(
      getActor(req),
      req.params.id,
      req.body,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(201).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getOrderDisputeHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await getOrderDispute(getActor(req), req.params.id);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function fileOrderDisputeHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await fileOrderDispute(
      getActor(req),
      req.params.id,
      req.body,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(201).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getOwnerReviewStatusHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await getOwnerReviewStatus(getActor(req), req.params.id);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function submitOwnerReviewHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await submitOwnerReview(
      getActor(req),
      req.params.id,
      req.body,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(201).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}
