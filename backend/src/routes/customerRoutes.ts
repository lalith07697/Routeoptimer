import { Role } from "../constants.js";
import { Router } from "express";
import { cancelMyOrder, customerProfile, myOrders } from "../controllers/customerController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const customerRouter = Router();

customerRouter.get("/me", requireAuth, requireRole(Role.customer), customerProfile);
customerRouter.get("/me/orders", requireAuth, requireRole(Role.customer), myOrders);
customerRouter.patch("/me/orders/:id/cancel", requireAuth, requireRole(Role.customer), cancelMyOrder);
