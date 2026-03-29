import { Request, Response } from "express";

import {
  createSavedAddress,
  deleteSavedAddress,
  getRenterProfile,
  getRenterReviewStatus,
  getRenterSubscriptionSummary,
  listSavedAddresses,
  submitRenterReview,
  updateRenterProfile,
  updateSavedAddress
} from "../services/renter.service";
import { ServiceError, handleControllerError } from "../utils/service-error";

function getActor(req: Request) {
  if (!req.user) {
    throw new ServiceError(401, "Unauthorized");
  }

  return {
    id: req.user.id,
    roles: req.user.roles
  };
}

export async function getRenterProfileHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await getRenterProfile(getActor(req));
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function updateRenterProfileHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await updateRenterProfile(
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

export async function listSavedAddressesHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await listSavedAddresses(getActor(req));
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function createSavedAddressHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await createSavedAddress(
      getActor(req),
      req.body,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(201).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function updateSavedAddressHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await updateSavedAddress(
      getActor(req),
      req.params.id,
      req.body,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function deleteSavedAddressHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await deleteSavedAddress(
      getActor(req),
      req.params.id,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getRenterSubscriptionSummaryHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const result = await getRenterSubscriptionSummary(getActor(req));
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getRenterReviewStatusHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await getRenterReviewStatus(getActor(req), req.params.orderId);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function submitRenterReviewHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await submitRenterReview(
      getActor(req),
      req.params.orderId,
      req.body,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(201).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}
