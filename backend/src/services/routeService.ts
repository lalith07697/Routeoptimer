import axios from "axios";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { OrderStatus } from "../constants.js";
import { dayRange } from "../utils/date.js";
import { HttpError } from "../utils/httpError.js";

type OptimizeInput = {
  riderId: string;
  deliveryDate: string;
  orderIds?: string[];
  riderLocation?: { latitude: number; longitude: number };
};

type OptimizerStop = {
  id: string;
  customerName: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceFromPrevious: number;
};

type OptimizerResponse = {
  optimizedOrder: OptimizerStop[];
  totalDistance: number;
  estimatedTime: number;
  path: Array<{ latitude: number; longitude: number }>;
};

export async function optimizeAndSaveRoute(input: OptimizeInput) {
  const rider = await prisma.rider.findUnique({ where: { id: input.riderId }, include: { user: true } });
  if (!rider) throw new HttpError(404, "Rider not found");

  const dateRange = dayRange(input.deliveryDate);
  const orders = await prisma.order.findMany({
    where: {
      deliveryDate: dateRange,
      status: { in: [OrderStatus.pending, OrderStatus.confirmed, OrderStatus.packed, OrderStatus.ready_for_pickup, OrderStatus.rider_assigned] },
      ...(input.orderIds?.length ? { id: { in: input.orderIds } } : {})
    }
  });

  if (!orders.length) throw new HttpError(400, "No pending deliveries found for this date");

  const start = input.riderLocation ?? {
    latitude: rider.currentLatitude,
    longitude: rider.currentLongitude
  };

  const optimizerResponse = await callOptimizer({
    riderLocation: start,
    deliveryLocations: orders.map((order) => ({
      id: order.id,
      customerName: order.customerName,
      address: order.address,
      latitude: order.latitude,
      longitude: order.longitude
    }))
  });

  const route = await prisma.$transaction(async (tx) => {
    const created = await tx.route.create({
      data: {
        riderId: rider.id,
        deliveryDate: new Date(`${input.deliveryDate}T00:00:00.000Z`),
        totalDistance: optimizerResponse.totalDistance,
        estimatedTime: optimizerResponse.estimatedTime,
        polyline: JSON.stringify(optimizerResponse.path),
        stops: {
          create: optimizerResponse.optimizedOrder.map((stop, index) => ({
            orderId: stop.id,
            stopNumber: index + 1,
            distanceFromPrevious: stop.distanceFromPrevious
          }))
        }
      },
      include: routeInclude
    });

    await tx.order.updateMany({
      where: { id: { in: optimizerResponse.optimizedOrder.map((stop) => stop.id) } },
      data: { riderId: rider.id, status: OrderStatus.rider_assigned }
    });

    return created;
  });

  return route;
}

export const routeInclude = {
  rider: { include: { user: { select: { id: true, name: true, email: true, role: true } } } },
  stops: { orderBy: { stopNumber: "asc" as const }, include: { order: true } }
};

async function callOptimizer(payload: {
  riderLocation: { latitude: number; longitude: number };
  deliveryLocations: Array<{
    id: string;
    customerName: string;
    address: string;
    latitude: number;
    longitude: number;
  }>;
}): Promise<OptimizerResponse> {
  try {
    const response = await axios.post<OptimizerResponse>(`${env.OPTIMIZATION_SERVICE_URL}/optimize`, payload, {
      timeout: 8000
    });
    return response.data;
  } catch {
    return localNearestNeighbor(payload);
  }
}

function localNearestNeighbor(payload: Parameters<typeof callOptimizer>[0]): OptimizerResponse {
  const remaining = [...payload.deliveryLocations];
  const optimizedOrder: OptimizerStop[] = [];
  let current = payload.riderLocation;
  let totalDistance = 0;

  while (remaining.length) {
    remaining.sort((a, b) => haversine(current, a) - haversine(current, b));
    const next = remaining.shift()!;
    const leg = haversine(current, next);
    totalDistance += leg;
    optimizedOrder.push({ ...next, distanceFromPrevious: Number(leg.toFixed(2)) });
    current = next;
  }

  return {
    optimizedOrder,
    totalDistance: Number(totalDistance.toFixed(2)),
    estimatedTime: Math.ceil((totalDistance / 28) * 60),
    path: [payload.riderLocation, ...optimizedOrder.map((stop) => ({ latitude: stop.latitude, longitude: stop.longitude }))]
  };
}

function haversine(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const radiusKm = 6371;
  const dLat = degreesToRadians(b.latitude - a.latitude);
  const dLon = degreesToRadians(b.longitude - a.longitude);
  const lat1 = degreesToRadians(a.latitude);
  const lat2 = degreesToRadians(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return radiusKm * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function degreesToRadians(value: number) {
  return (value * Math.PI) / 180;
}
