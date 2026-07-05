import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { broadcastRiderLocation } from "../realtime/socket.js";
import { HttpError } from "../utils/httpError.js";

const updateLocationSchema = z.object({
  orderId: z.string().optional(),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  speedKph: z.coerce.number().min(0).optional(),
  heading: z.coerce.number().min(0).max(360).optional()
});

export const updateMyLocation = asyncHandler(async (req, res) => {
  const payload = updateLocationSchema.parse(req.body);
  const rider = await prisma.rider.findUnique({ where: { userId: req.user!.id } });
  if (!rider) throw new HttpError(404, "Rider profile not found");

  const event = await prisma.$transaction(async (tx) => {
    await tx.rider.update({
      where: { id: rider.id },
      data: {
        currentLatitude: payload.latitude,
        currentLongitude: payload.longitude,
        status: "online"
      }
    });

    return tx.trackingHistory.create({
      data: {
        riderId: rider.id,
        orderId: payload.orderId,
        latitude: payload.latitude,
        longitude: payload.longitude,
        speedKph: payload.speedKph,
        heading: payload.heading
      }
    });
  });

  const locationEvent = {
    riderId: rider.id,
    orderId: payload.orderId,
    latitude: event.latitude,
    longitude: event.longitude,
    speedKph: event.speedKph ?? undefined,
    heading: event.heading ?? undefined,
    createdAt: event.createdAt.toISOString()
  };

  broadcastRiderLocation(locationEvent);
  res.status(201).json(locationEvent);
});

export const latestRiderLocations = asyncHandler(async (_req, res) => {
  const riders = await prisma.rider.findMany({
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { updatedAt: "desc" }
  });
  res.json(riders);
});
