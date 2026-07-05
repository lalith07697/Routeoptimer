import axios from 'axios';
import { logger } from '../../utils/logger';

export interface GeocodedLocation {
  lat: number;
  lng: number;
  displayName: string;
}

// Geocode an address string using Nominatim (free, no API key required)
export const geocodeAddress = async (addressString: string): Promise<GeocodedLocation | null> => {
  try {
    const response = await axios.get('https://nominatim.openstreetmap.org/search', {
      params: {
        q: addressString,
        format: 'json',
        limit: 1,
        addressdetails: 1,
      },
      headers: {
        'User-Agent': 'DeliveryRouteOptimizer/1.0 (contact@routeoptimizer.com)',
        'Accept-Language': 'en',
      },
      timeout: 5000,
    });

    if (response.data && response.data.length > 0) {
      const result = response.data[0];
      return {
        lat: parseFloat(result.lat),
        lng: parseFloat(result.lon),
        displayName: result.display_name,
      };
    }
    return null;
  } catch (err) {
    logger.warn(`Geocoding failed for "${addressString}":`, err);
    return null;
  }
};

// Search addresses for autocomplete
export const searchAddresses = async (query: string): Promise<GeocodedLocation[]> => {
  try {
    const response = await axios.get('https://nominatim.openstreetmap.org/search', {
      params: {
        q: query,
        format: 'json',
        limit: 5,
        addressdetails: 1,
        countrycodes: 'in', // India-focused
      },
      headers: {
        'User-Agent': 'DeliveryRouteOptimizer/1.0 (contact@routeoptimizer.com)',
        'Accept-Language': 'en',
      },
      timeout: 5000,
    });

    if (!response.data) return [];

    return response.data.map((r: any) => ({
      lat: parseFloat(r.lat),
      lng: parseFloat(r.lon),
      displayName: r.display_name,
    }));
  } catch (err) {
    logger.warn('Address search failed:', err);
    return [];
  }
};

// Get road-following polyline from OSRM (actual road geometry)
export const getRoutePolyline = async (
  waypoints: Array<{ lat: number; lng: number }>
): Promise<{ polyline: [number, number][]; distance: number; duration: number } | null> => {
  if (waypoints.length < 2) return null;

  try {
    const coords = waypoints.map(w => `${w.lng},${w.lat}`).join(';');
    const url = `http://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`;

    const response = await axios.get(url, { timeout: 10000 });

    if (response.data.code === 'Ok') {
      const route = response.data.routes[0];
      const coords = route.geometry.coordinates.map(([lng, lat]: [number, number]) => [lat, lng] as [number, number]);
      return {
        polyline: coords,
        distance: route.distance / 1000, // Convert to km
        duration: Math.round(route.duration / 60), // Convert to minutes
      };
    }
    return null;
  } catch (err) {
    logger.warn('OSRM routing failed:', err);
    return null;
  }
};
