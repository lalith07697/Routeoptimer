import { Role } from "../constants.js";
import { Router } from "express";
import { latestRiderLocations, updateMyLocation } from "../controllers/trackingController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const trackingRouter = Router();

trackingRouter.post("/rider/location", requireAuth, requireRole(Role.rider), updateMyLocation);
trackingRouter.get("/riders/live", requireAuth, requireRole(Role.admin), latestRiderLocations);
