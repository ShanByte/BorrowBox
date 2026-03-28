import { Request, Response } from "express";

import { getTransactions as getTransactionsService } from "../services/payment.service";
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

export async function getAdminPayments(req: Request, res: Response): Promise<void> {
  const result = await getTransactionsService(getActor(req), req.query);
  res.status(200).json(result);
}
