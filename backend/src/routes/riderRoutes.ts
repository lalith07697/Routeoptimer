import { Router } from "express";
import { Role } from "../constants.js";
import { listRiders, myAssignedOrders } from "../controllers/riderController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const riderRouter = Router();

riderRouter.get("/", requireAuth, requireRole(Role.admin), listRiders);
riderRouter.get("/me/orders", requireAuth, requireRole(Role.rider), myAssignedOrders);
