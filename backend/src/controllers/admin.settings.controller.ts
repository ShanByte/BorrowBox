import { Request, Response } from "express";

import {
  addAdmin,
  getAuditLogs,
  getSettings,
  revokeAdmin,
  updateSettings
} from "../services/admin.settings.service";
import { ServiceError } from "../utils/service-error";

function getActor(req: Request) {
  if (!req.user) {
    throw new ServiceError(401, "Unauthorized");
  }

  return {
    id: req.user.id,
    roles: req.user.roles
  };
}

export async function getAdminSettings(req: Request, res: Response) {
  const result = await getSettings(getActor(req));
  res.status(200).json(result);
}

export async function updateAdminSettings(req: Request, res: Response) {
  const result = await updateSettings(
    getActor(req),
    req.body,
    req.ip,
    req.get("user-agent") ?? undefined
  );
  res.status(200).json(result);
}

export async function addAdminHandler(req: Request, res: Response) {
  const result = await addAdmin(
    getActor(req),
    req.body,
    req.ip,
    req.get("user-agent") ?? undefined
  );
  res.status(201).json(result);
}

export async function revokeAdminHandler(req: Request, res: Response) {
  const result = await revokeAdmin(
    getActor(req),
    req.params.id,
    req.ip,
    req.get("user-agent") ?? undefined
  );
  res.status(200).json(result);
}

export async function getAuditLogsHandler(req: Request, res: Response) {
  const result = await getAuditLogs(getActor(req), req.query);
  res.status(200).json(result);
}
