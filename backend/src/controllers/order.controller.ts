import { Request, Response } from "express";

import {
  cancelOrder,
  confirmOrder,
  createOrder,
  getOrderById,
  listOrders,
  previewOrder,
  resolveOrderDispute
} from "../services/order.service";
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

export async function createOrderHandler(req: Request, res: Response): Promise<void> {
  try {
    const order = await createOrder(getActor(req), req.body);
    res.status(201).json(order);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function previewOrderHandler(req: Request, res: Response): Promise<void> {
  try {
    const orderPreview = await previewOrder(getActor(req), req.body);
    res.status(200).json(orderPreview);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function listOrdersHandler(req: Request, res: Response): Promise<void> {
  try {
    const orders = await listOrders(getActor(req), req.query);
    res.status(200).json(orders);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getOrderHandler(req: Request, res: Response): Promise<void> {
  try {
    const order = await getOrderById(req.params.id, getActor(req));
    res.status(200).json(order);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function confirmOrderHandler(req: Request, res: Response): Promise<void> {
  try {
    const order = await confirmOrder(req.params.id, getActor(req));
    res.status(200).json(order);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function cancelOrderHandler(req: Request, res: Response): Promise<void> {
  try {
    const order = await cancelOrder(req.params.id, getActor(req), req.body);
    res.status(200).json(order);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function resolveOrderDisputeHandler(req: Request, res: Response): Promise<void> {
  try {
    const order = await resolveOrderDispute(
      req.params.id,
      getActor(req).id,
      req.body,
      req.ip,
      req.get("user-agent") ?? undefined
    );
    res.status(200).json(order);
  } catch (error) {
    handleControllerError(res, error);
  }
}
