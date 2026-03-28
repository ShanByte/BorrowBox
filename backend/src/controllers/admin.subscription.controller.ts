import { Request, Response } from "express";

import {
  extendSubscription,
  getSubscriptions,
  revokeSubscription,
  toggleSubscriptionAutoRenew
} from "../services/admin.subscription.service";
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

export async function getAdminSubscriptions(req: Request, res: Response) {
  const result = await getSubscriptions(getActor(req), req.query);
  res.status(200).json(result);
}

export async function toggleSubscriptionAutoRenewHandler(req: Request, res: Response) {
  const result = await toggleSubscriptionAutoRenew(
    getActor(req),
    req.params.id,
    req.body,
    req.ip,
    req.get("user-agent") ?? undefined
  );
  res.status(200).json(result);
}

export async function revokeSubscriptionHandler(req: Request, res: Response) {
  const result = await revokeSubscription(
    getActor(req),
    req.params.id,
    req.ip,
    req.get("user-agent") ?? undefined
  );
  res.status(200).json(result);
}

export async function extendSubscriptionHandler(req: Request, res: Response) {
  const result = await extendSubscription(
    getActor(req),
    req.params.id,
    req.body,
    req.ip,
    req.get("user-agent") ?? undefined
  );
  res.status(200).json(result);
}
