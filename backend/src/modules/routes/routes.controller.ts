import { Request, Response } from 'express';
import { prisma } from '../../config/prisma';
import { asyncHandler, AppError } from '../../middleware/error.handler';
import { getRoutePolyline } from '../geocoding/geocoding.service';
import axios from 'axios';
import { logger } from '../../utils/logger';

// ─── TypeScript VRP Fallback: Nearest Neighbor + 2-opt ──────────────────────

interface Point {
  id: string;
  lat: number;
  lng: number;
  label?: string;
}

const haversineDistance = (a: Point, b: Point): number => {
  const R = 6371;
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLng = (b.lng - a.lng) * Math.PI / 180;
  const lat1 = a.lat * Math.PI / 180;
  const lat2 = b.lat * Math.PI / 180;
  const aVal = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(aVal), Math.sqrt(1 - aVal));
};

const nearestNeighbor = (depot: Point, stops: Point[]): Point[] => {
  const unvisited = [...stops];
  const route: Point[] = [];
  let current = depot;

  while (unvisited.length > 0) {
    let minDist = Infinity;
    let nearest = 0;
    unvisited.forEach((p, i) => {
      const d = haversineDistance(current, p);
      if (d < minDist) { minDist = d; nearest = i; }
    });
    route.push(unvisited[nearest]);
    current = unvisited[nearest];
    unvisited.splice(nearest, 1);
  }
  return route;
};

const twoOpt = (route: Point[]): Point[] => {
  let improved = true;
  let best = [...route];

  while (improved) {
    improved = false;
    for (let i = 0; i < best.length - 1; i++) {
      for (let j = i + 1; j < best.length; j++) {
        const currentDist = haversineDistance(best[i], best[i + 1 < best.length ? i + 1 : 0]) +
          haversineDistance(best[j], best[j + 1 < best.length ? j + 1 : 0]);
        const newDist = haversineDistance(best[i], best[j]) +
          haversineDistance(best[i + 1 < best.length ? i + 1 : 0], best[j + 1 < best.length ? j + 1 : 0]);
        if (newDist < currentDist) {
          const segment = best.slice(i + 1, j + 1).reverse();
          best = [...best.slice(0, i + 1), ...segment, ...best.slice(j + 1)];
          improved = true;
        }
      }
    }
  }
  return best;
};

// POST /api/routes/optimize
export const optimizeRoute = asyncHandler(async (req: Request, res: Response) => {
  const { orderId, date, riderId } = req.body;

  // Collect eligible orders for the given date
  const targetDate = date ? new Date(date) : new Date();
  targetDate.setHours(0, 0, 0, 0);
  const nextDay = new Date(targetDate);
  nextDay.setDate(nextDay.getDate() + 1);

  const orders = await prisma.order.findMany({
    where: {
      status: { in: ['CONFIRMED', 'PACKED', 'READY_FOR_PICKUP', 'RIDER_ASSIGNED'] },
      ...(riderId ? { riderId } : {}),
      address: { isGeocoded: true },
    },
    include: { address: true, customer: { select: { name: true } } },
  });

  if (orders.length === 0) throw new AppError('No eligible orders to optimize', 400);

  // Warehouse/depot location (Bangalore center as default)
  const depot: Point = { id: 'depot', lat: 12.9716, lng: 77.5946, label: 'Warehouse' };

  const stops: Point[] = orders.map(o => ({
    id: o.id,
    lat: o.address.lat!,
    lng: o.address.lng!,
    label: o.customer.name,
  }));

  let optimizedStops: Point[];

  // Try Python optimization service first
  try {
    const optimServiceUrl = process.env.OPTIMIZATION_SERVICE_URL || 'http://localhost:8001';
    const response = await axios.post(`${optimServiceUrl}/optimize`, {
      depot,
      stops,
      num_vehicles: 1,
    }, { timeout: 10000 });

    if (response.data.success) {
      const sequence = response.data.data.sequence as string[];
      optimizedStops = sequence.map(id => stops.find(s => s.id === id)!).filter(Boolean);
    } else {
      throw new Error('Optimization service returned failure');
    }
  } catch (err) {
    logger.warn('Python optimization service unavailable, using TypeScript fallback');
    const nn = nearestNeighbor(depot, stops);
    optimizedStops = twoOpt(nn);
  }

  // Get road polyline from OSRM
  const waypoints = [depot, ...optimizedStops];
  const routeData = await getRoutePolyline(waypoints);

  // Calculate total distance
  let totalDistance = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    totalDistance += haversineDistance(waypoints[i], waypoints[i + 1]);
  }

  res.json({
    success: true,
    data: {
      sequence: optimizedStops.map((s, i) => ({ ...s, stopNumber: i + 1 })),
      totalDistance: routeData?.distance || totalDistance,
      estimatedDuration: routeData?.duration || Math.round(totalDistance * 3), // ~3 min/km estimate
      polyline: routeData?.polyline || [],
      depot,
    },
  });
});

// POST /api/routes/generate - Generate and save route for rider
export const generateRoute = asyncHandler(async (req: Request, res: Response) => {
  const { riderId, date, orderIds } = req.body;

  if (!riderId) throw new AppError('Rider ID is required', 400);

  const rider = await prisma.rider.findUnique({ where: { id: riderId } });
  if (!rider) throw new AppError('Rider not found', 404);

  const targetDate = date ? new Date(date) : new Date();
  targetDate.setHours(0, 0, 0, 0);
  const nextDay = new Date(targetDate);
  nextDay.setDate(nextDay.getDate() + 1);

  const orders = await prisma.order.findMany({
    where: {
      id: orderIds ? { in: orderIds } : undefined,
      status: { in: ['CONFIRMED', 'PACKED', 'READY_FOR_PICKUP'] },
      address: { isGeocoded: true },
    },
    include: { address: true },
  });

  if (orders.length === 0) throw new AppError('No eligible orders', 400);

  const depot: Point = { id: 'depot', lat: 12.9716, lng: 77.5946 };
  const stops: Point[] = orders.map(o => ({ id: o.id, lat: o.address.lat!, lng: o.address.lng! }));

  let optimizedStops: Point[];
  try {
    const optimServiceUrl = process.env.OPTIMIZATION_SERVICE_URL || 'http://localhost:8001';
    const response = await axios.post(`${optimServiceUrl}/optimize`, { depot, stops, num_vehicles: 1 }, { timeout: 10000 });
    if (response.data.success) {
      const sequence = response.data.data.sequence as string[];
      optimizedStops = sequence.map(id => stops.find(s => s.id === id)!).filter(Boolean);
    } else throw new Error('failed');
  } catch {
    logger.warn('Using TS fallback for route generation');
    optimizedStops = twoOpt(nearestNeighbor(depot, stops));
  }

  const waypoints = [depot, ...optimizedStops];
  const routeData = await getRoutePolyline(waypoints);

  let totalDistance = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    totalDistance += haversineDistance(waypoints[i], waypoints[i + 1]);
  }

  // Save route to DB
  const route = await prisma.route.create({
    data: {
      riderId,
      date: targetDate,
      totalStops: optimizedStops.length,
      totalDistanceKm: routeData?.distance || totalDistance,
      estimatedMinutes: routeData?.duration || Math.round(totalDistance * 3),
      polyline: JSON.stringify(routeData?.polyline || []),
      startLat: depot.lat,
      startLng: depot.lng,
      routeStops: {
        create: optimizedStops.map((stop, i) => ({
          orderId: stop.id,
          riderId,
          stopNumber: i + 1,
          lat: stop.lat,
          lng: stop.lng,
          distanceKm: i > 0 ? haversineDistance(optimizedStops[i - 1], stop) : haversineDistance(depot, stop),
          etaMinutes: Math.round((i + 1) * 15),
        })),
      },
    },
    include: { routeStops: { include: { order: { include: { address: true } } } } },
  });

  // Assign rider to all orders
  await prisma.order.updateMany({
    where: { id: { in: orders.map(o => o.id) } },
    data: { riderId, status: 'RIDER_ASSIGNED' },
  });

  res.status(201).json({ success: true, data: route });
});

// GET /api/routes - List routes
export const getRoutes = asyncHandler(async (req: Request, res: Response) => {
  const { riderId, date } = req.query;
  const where: any = {};
  if (riderId) where.riderId = riderId;
  if (date) {
    const d = new Date(date as string);
    d.setHours(0, 0, 0, 0);
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    where.date = { gte: d, lt: next };
  }

  const routes = await prisma.route.findMany({
    where,
    include: { rider: { select: { name: true } }, routeStops: { orderBy: { stopNumber: 'asc' } } },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ success: true, data: routes });
});
