import { Request, Response } from "express";

import {
  assignDeliveryAgent,
  getDeliveryJobs
} from "../services/admin.delivery.service";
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

export async function getAdminDeliveryJobs(req: Request, res: Response) {
  const result = await getDeliveryJobs(getActor(req));
  res.status(200).json(result);
}

export async function assignDeliveryAgentHandler(req: Request, res: Response) {
  const result = await assignDeliveryAgent(
    getActor(req),
    req.params.id,
    req.body,
    req.ip,
    req.get("user-agent") ?? undefined
  );
  res.status(200).json(result);
}
