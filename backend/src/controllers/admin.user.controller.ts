import { Request, Response } from "express";

import {
  approveKyc,
  freezeUser,
  getKycQueue,
  getOwnerPayouts,
  getUserById,
  getUsers,
  rejectKyc,
  unfreezeUser
} from "../services/admin.user.service";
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

export async function getAdminUsers(req: Request, res: Response): Promise<void> {
  try {
    const result = await getUsers(getActor(req), req.query);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getAdminKycQueue(req: Request, res: Response): Promise<void> {
  try {
    const result = await getKycQueue(getActor(req), req.query);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getAdminUser(req: Request, res: Response): Promise<void> {
  try {
    const result = await getUserById(getActor(req), req.params.id);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getAdminOwnerPayouts(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const result = await getOwnerPayouts(getActor(req), req.query);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function approveKycHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await approveKyc(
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

export async function rejectKycHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await rejectKyc(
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

export async function freezeUserHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await freezeUser(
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

export async function unfreezeUserHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await unfreezeUser(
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
