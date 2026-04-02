import { Request, Response } from "express";

import {
  acceptDeliveryJob,
  getAvailableDeliveryJobs,
  getDeliveryEarnings,
  getDeliveryHistory,
  getDeliveryJobDetail,
  getDeliveryOverview,
  getDeliveryProfile,
  getOwnerEarnings,
  getOwnerOverview,
  getMyDeliveryJobs,
  getMyKyc,
  getOwnedTool,
  getToolImageSuggestion,
  listOwnedTools,
  submitMyKyc,
  updateDeliveryProfile,
  updateMyDeliveryJobStatus
} from "../services/member.service";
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

export async function listOwnedToolsHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await listOwnedTools(getActor(req), req.query);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getOwnedToolHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await getOwnedTool(getActor(req), req.params.id);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getToolImageSuggestionHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const result = await getToolImageSuggestion(getActor(req), req.query);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getOwnerOverviewHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await getOwnerOverview(getActor(req));
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getOwnerEarningsHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await getOwnerEarnings(getActor(req));
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getMyDeliveryJobsHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await getMyDeliveryJobs(getActor(req), req.query);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getDeliveryOverviewHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await getDeliveryOverview(getActor(req));
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getAvailableDeliveryJobsHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const result = await getAvailableDeliveryJobs(getActor(req));
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getDeliveryJobDetailHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await getDeliveryJobDetail(getActor(req), req.params.id);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function acceptDeliveryJobHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await acceptDeliveryJob(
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

export async function updateMyDeliveryJobStatusHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const result = await updateMyDeliveryJobStatus(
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

export async function getDeliveryHistoryHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await getDeliveryHistory(getActor(req), req.query);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getDeliveryEarningsHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await getDeliveryEarnings(getActor(req));
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getDeliveryProfileHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await getDeliveryProfile(getActor(req));
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function updateDeliveryProfileHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await updateDeliveryProfile(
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

export async function getMyKycHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await getMyKyc(getActor(req));
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function submitMyKycHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await submitMyKyc(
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
