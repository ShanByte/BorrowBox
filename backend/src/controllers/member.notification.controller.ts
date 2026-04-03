import { Request, Response } from "express";

import {
  getMemberNotifications,
  markAllMemberNotificationsRead,
  markMemberNotificationRead
} from "../services/member.notification.service";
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

export async function getMemberNotificationsHandler(req: Request, res: Response) {
  const result = await getMemberNotifications(getActor(req), req.query);
  res.status(200).json(result);
}

export async function markMemberNotificationReadHandler(req: Request, res: Response) {
  const result = await markMemberNotificationRead(getActor(req), req.params.id);
  res.status(200).json(result);
}

export async function markAllMemberNotificationsReadHandler(req: Request, res: Response) {
  const result = await markAllMemberNotificationsRead(getActor(req));
  res.status(200).json(result);
}
