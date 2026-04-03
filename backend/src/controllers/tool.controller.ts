import { Request, Response } from "express";

import {
  approveTool,
  createTool,
  deleteTool,
  getAdminToolById,
  getAdminTools,
  getToolAvailability,
  getToolById,
  listToolCategories,
  rejectTool,
  searchTools,
  updateTool
} from "../services/tool.service";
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

export async function listTools(req: Request, res: Response): Promise<void> {
  try {
    const tools = await searchTools(req.query);
    res.status(200).json(tools);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getTool(req: Request, res: Response): Promise<void> {
  try {
    const tool = await getToolById(req.params.id);
    res.status(200).json(tool);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function listToolCategoriesHandler(req: Request, res: Response): Promise<void> {
  try {
    const categories = await listToolCategories();
    res.status(200).json(categories);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function createToolHandler(req: Request, res: Response): Promise<void> {
  try {
    const tool = await createTool(getActor(req), req.body);
    res.status(201).json(tool);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function updateToolHandler(req: Request, res: Response): Promise<void> {
  try {
    const tool = await updateTool(req.params.id, getActor(req), req.body);
    res.status(200).json(tool);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function deleteToolHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await deleteTool(req.params.id, getActor(req));
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function approveToolHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await approveTool(
      req.params.id,
      getActor(req).id,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function rejectToolHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await rejectTool(
      req.params.id,
      getActor(req).id,
      req.body,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getToolAvailabilityHandler(req: Request, res: Response): Promise<void> {
  try {
    const blocks = await getToolAvailability(req.params.id, req.query);
    res.status(200).json(blocks);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function listAdminTools(req: Request, res: Response): Promise<void> {
  try {
    const result = await getAdminTools(getActor(req), req.query);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getAdminTool(req: Request, res: Response): Promise<void> {
  try {
    const result = await getAdminToolById(getActor(req), req.params.id);
    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}
