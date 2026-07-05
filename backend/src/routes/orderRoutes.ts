import { Router } from "express";
import { Role } from "../constants.js";
import { assignOrder, createOrder, getOrdersByDate, listOrders, updateOrderStatus } from "../controllers/orderController.js";
import { optionalAuth, requireAuth, requireRole } from "../middleware/auth.js";

export const orderRouter = Router();

orderRouter.post("/", optionalAuth, createOrder);
orderRouter.get("/", requireAuth, requireRole(Role.admin), listOrders);
orderRouter.get("/date/:date", requireAuth, requireRole(Role.admin, Role.rider), getOrdersByDate);
orderRouter.patch("/:id/assign", requireAuth, requireRole(Role.admin), assignOrder);
orderRouter.patch("/:id/status", requireAuth, requireRole(Role.admin, Role.rider), updateOrderStatus);
