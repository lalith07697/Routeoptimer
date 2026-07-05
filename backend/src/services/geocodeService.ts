import axios from "axios";

type Coordinates = { latitude: number; longitude: number };

const fallbackCoordinates: Coordinates = {
  latitude: 12.9716,
  longitude: 77.5946
};

export async function geocodeAddress(address: string): Promise<Coordinates> {
  try {
    const response = await axios.get("https://nominatim.openstreetmap.org/search", {
      params: { q: address, format: "json", limit: 1 },
      headers: { "User-Agent": "delivery-route-optimizer-mvp/1.0" },
      timeout: 4500
    });
    const first = response.data?.[0];
    if (first?.lat && first?.lon) {
      return { latitude: Number(first.lat), longitude: Number(first.lon) };
    }
  } catch {
    // Local development should still work when geocoding is unavailable.
  }

  return fallbackCoordinates;
}
