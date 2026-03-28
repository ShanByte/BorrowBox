import { Request, Response } from "express";

import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead
} from "../services/admin.notification.service";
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

export async function getAdminNotifications(req: Request, res: Response) {
  const result = await getNotifications(getActor(req), req.query);
  res.status(200).json(result);
}

export async function markAdminNotificationRead(req: Request, res: Response) {
  const result = await markNotificationRead(getActor(req), req.params.id);
  res.status(200).json(result);
}

export async function markAllAdminNotificationsRead(req: Request, res: Response) {
  const result = await markAllNotificationsRead(getActor(req));
  res.status(200).json(result);
}
