import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { Role } from "../constants.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { optimizeAndSaveRoute, routeInclude } from "../services/routeService.js";
import { HttpError } from "../utils/httpError.js";

const optimizeSchema = z.object({
  riderId: z.string().min(1),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  orderIds: z.array(z.string()).optional(),
  riderLocation: z
    .object({
      latitude: z.coerce.number(),
      longitude: z.coerce.number()
    })
    .optional()
});

export const optimizeRoute = asyncHandler(async (req, res) => {
  const payload = optimizeSchema.parse(req.body);
  const route = await optimizeAndSaveRoute(payload);
  res.status(201).json(route);
});

export const routeHistory = asyncHandler(async (_req, res) => {
  const routes = await prisma.route.findMany({
    include: routeInclude,
    orderBy: { createdAt: "desc" },
    take: 50
  });
  res.json(routes);
});

export const myRoutes = asyncHandler(async (req, res) => {
  if (req.user?.role !== Role.rider) throw new HttpError(403, "Rider access required");

  const rider = await prisma.rider.findUnique({ where: { userId: req.user.id } });
  if (!rider) return res.json([]);

  const routes = await prisma.route.findMany({
    where: { riderId: rider.id },
    include: routeInclude,
    orderBy: { createdAt: "desc" }
  });
  res.json(routes);
});
