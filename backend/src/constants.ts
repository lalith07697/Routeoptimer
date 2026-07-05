export const roles = ["admin", "rider", "customer"] as const;
export const orderStatuses = [
  "pending",
  "confirmed",
  "packed",
  "ready_for_pickup",
  "rider_assigned",
  "picked_up",
  "out_for_delivery",
  "nearby",
  "delivered",
  "cancelled",
  "failed_delivery",
  "returned"
] as const;

export type Role = (typeof roles)[number];
export type OrderStatus = (typeof orderStatuses)[number];

export const Role = {
  admin: "admin",
  rider: "rider",
  customer: "customer"
} as const;

export const OrderStatus = {
  pending: "pending",
  confirmed: "confirmed",
  packed: "packed",
  ready_for_pickup: "ready_for_pickup",
  rider_assigned: "rider_assigned",
  picked_up: "picked_up",
  out_for_delivery: "out_for_delivery",
  nearby: "nearby",
  delivered: "delivered",
  cancelled: "cancelled",
  failed_delivery: "failed_delivery",
  returned: "returned"
} as const;
