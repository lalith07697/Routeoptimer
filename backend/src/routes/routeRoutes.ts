import { Router } from "express";
import { Role } from "../constants.js";
import { myRoutes, optimizeRoute, routeHistory } from "../controllers/routeController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const routeRouter = Router();

routeRouter.post("/optimize", requireAuth, requireRole(Role.admin), optimizeRoute);
routeRouter.get("/history", requireAuth, requireRole(Role.admin), routeHistory);
routeRouter.get("/my-routes", requireAuth, requireRole(Role.rider), myRoutes);
