import { Request, Response } from "express";

import {
  getMyOwnerBankDetails,
  getMyProfile,
  upsertMyOwnerBankDetails,
  updateMyProfile
} from "../services/account.service";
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

export async function getMyProfileHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await getMyProfile(getActor(req));
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function updateMyProfileHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await updateMyProfile(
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

export async function getMyOwnerBankDetailsHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const result = await getMyOwnerBankDetails(getActor(req));
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function upsertMyOwnerBankDetailsHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const result = await upsertMyOwnerBankDetails(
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
