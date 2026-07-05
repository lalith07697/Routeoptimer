export type Role = "admin" | "rider" | "customer";
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "packed"
  | "ready_for_pickup"
  | "rider_assigned"
  | "picked_up"
  | "out_for_delivery"
  | "nearby"
  | "delivered"
  | "cancelled"
  | "failed_delivery"
  | "returned";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

export type AuthResponse = {
  token: string;
  user: User;
};

export type Order = {
  id: string;
  customerName: string;
  productName: string;
  quantity: number;
  weightKg: number;
  address: string;
  latitude: number;
  longitude: number;
  deliveryDate: string;
  status: OrderStatus;
  revenue?: number;
  etaMinutes?: number | null;
  riderId?: string | null;
  rider?: Rider | null;
};

export type Rider = {
  id: string;
  userId: string;
  currentLatitude: number;
  currentLongitude: number;
  user: User;
};

export type RouteStop = {
  id: string;
  stopNumber: number;
  distanceFromPrevious: number;
  order: Order;
};

export type OptimizedRoute = {
  id: string;
  riderId: string;
  deliveryDate: string;
  totalDistance: number;
  estimatedTime: number;
  polyline?: string;
  rider: Rider;
  stops: RouteStop[];
  createdAt: string;
};
