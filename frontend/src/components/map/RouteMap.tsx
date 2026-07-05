import { MapContainer, Marker, Polyline, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";
import type { OptimizedRoute, Order } from "../../types/domain";

const markerIcon = new L.Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});

type Props = {
  route?: OptimizedRoute | null;
  orders?: Order[];
};

export function RouteMap({ route, orders = [] }: Props) {
  const parsedPath = route?.polyline ? (JSON.parse(route.polyline) as Array<{ latitude: number; longitude: number }>) : [];
  const routePoints = parsedPath.length
    ? parsedPath.map((point) => [point.latitude, point.longitude] as [number, number])
    : route?.stops.map((stop) => [stop.order.latitude, stop.order.longitude] as [number, number]) ?? [];
  const orderPoints = orders.map((order) => [order.latitude, order.longitude] as [number, number]);
  const points = routePoints.length ? routePoints : orderPoints;
  const center = points[0] ?? [12.9716, 77.5946];

  return (
    <MapContainer center={center} zoom={12} scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {routePoints.length > 1 && <Polyline positions={routePoints} pathOptions={{ color: "#0f9f8f", weight: 5 }} />}
      {(route?.stops ?? orders.map((order, index) => ({ id: order.id, stopNumber: index + 1, order }))).map((stop) => (
        <Marker key={stop.id} position={[stop.order.latitude, stop.order.longitude]} icon={markerIcon}>
          <Popup>
            <strong>Stop {stop.stopNumber}</strong>
            <br />
            {stop.order.customerName}
            <br />
            {stop.order.address}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
