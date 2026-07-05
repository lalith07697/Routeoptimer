import { useCallback } from 'react';
import axios from 'axios';

export interface Stop {
  id: string;
  lat: number;
  lng: number;
  orderId: string;
  customerName: string;
  address: string;
  status: string;
  stopNumber?: number;
}

export interface OptimizedRoute {
  stops: Stop[];
  totalDistanceKm: number;
  totalMinutes: number;
  polyline: [number, number][];
}

// Haversine distance formula (km)
function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const aHav =
    sinDLat * sinDLat +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * sinDLng * sinDLng;
  return R * 2 * Math.atan2(Math.sqrt(aHav), Math.sqrt(1 - aHav));
}

// Nearest Neighbor heuristic
function nearestNeighbor(start: { lat: number; lng: number }, stops: Stop[]): Stop[] {
  if (stops.length === 0) return [];
  const remaining = [...stops];
  const ordered: Stop[] = [];
  let current = start;

  while (remaining.length > 0) {
    let nearestIdx = 0;
    let nearestDist = haversine(current, remaining[0]);
    for (let i = 1; i < remaining.length; i++) {
      const d = haversine(current, remaining[i]);
      if (d < nearestDist) {
        nearestDist = d;
        nearestIdx = i;
      }
    }
    const nearest = remaining.splice(nearestIdx, 1)[0];
    ordered.push(nearest);
    current = nearest;
  }
  return ordered;
}

// 2-opt improvement
function twoOpt(stops: Stop[]): Stop[] {
  if (stops.length <= 2) return stops;
  let improved = true;
  let route = [...stops];

  while (improved) {
    improved = false;
    for (let i = 1; i < route.length - 1; i++) {
      for (let j = i + 1; j < route.length; j++) {
        const before =
          haversine(route[i - 1], route[i]) + haversine(route[j], route[j + 1] || route[j]);
        const after =
          haversine(route[i - 1], route[j]) + haversine(route[i], route[j + 1] || route[i]);
        if (after < before - 0.001) {
          // Reverse the segment between i and j
          route = [...route.slice(0, i), ...route.slice(i, j + 1).reverse(), ...route.slice(j + 1)];
          improved = true;
        }
      }
    }
  }
  return route;
}

// Get OSRM road polyline
async function getOSRMRoute(waypoints: Array<{ lat: number; lng: number }>) {
  if (waypoints.length < 2) return null;
  try {
    const coords = waypoints.map((w) => `${w.lng},${w.lat}`).join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`;
    const res = await axios.get(url, { timeout: 8000 });
    if (res.data.code === 'Ok') {
      const route = res.data.routes[0];
      return {
        polyline: route.geometry.coordinates.map(([lng, lat]: [number, number]) => [lat, lng] as [number, number]),
        distanceKm: route.distance / 1000,
        durationMin: Math.round(route.duration / 60),
      };
    }
  } catch {}
  return null;
}

export function useRouteOptimization() {
  const optimize = useCallback(
    async (
      warehouse: { lat: number; lng: number },
      stops: Stop[]
    ): Promise<OptimizedRoute> => {
      // Apply NN + 2-opt
      const nnOrdered = nearestNeighbor(warehouse, stops);
      const optimized = twoOpt(nnOrdered);

      // Calculate straight-line distances as fallback
      let totalDistanceKm = 0;
      const allPoints = [warehouse, ...optimized];
      for (let i = 0; i < allPoints.length - 1; i++) {
        totalDistanceKm += haversine(allPoints[i], allPoints[i + 1]);
      }

      // Try to get actual road polyline from OSRM
      const waypoints = [warehouse, ...optimized.map((s) => ({ lat: s.lat, lng: s.lng }))];
      const osrm = await getOSRMRoute(waypoints);

      return {
        stops: optimized.map((s, i) => ({ ...s, stopNumber: i + 1 })),
        totalDistanceKm: osrm ? osrm.distanceKm : totalDistanceKm,
        totalMinutes: osrm ? osrm.durationMin : Math.round((totalDistanceKm / 30) * 60),
        polyline: osrm
          ? osrm.polyline
          : allPoints.map((p) => [p.lat, p.lng] as [number, number]),
      };
    },
    []
  );

  return { optimize };
}
