import { api } from "./client";
import type { AuthResponse, OptimizedRoute, Order, OrderStatus, Rider } from "../types/domain";

export const authApi = {
  login: async (email: string, password: string) => (await api.post<AuthResponse>("/auth/login", { email, password })).data,
  register: async (payload: { name: string; email: string; password: string; role?: string }) =>
    (await api.post<AuthResponse>("/auth/register", payload)).data
};

export const ordersApi = {
  list: async (params?: { search?: string; deliveryDate?: string; status?: OrderStatus }) =>
    (await api.get<Order[]>("/orders", { params })).data,
  create: async (payload: {
    customerName: string;
    productName: string;
    quantity?: number;
    weightKg?: number;
    address: string;
    latitude?: number;
    longitude?: number;
    deliveryDate: string;
  }) => (await api.post<Order>("/orders", payload)).data,
  assign: async (id: string, riderId: string) => (await api.patch<Order>(`/orders/${id}/assign`, { riderId })).data,
  updateStatus: async (id: string, status: OrderStatus) => (await api.patch<Order>(`/orders/${id}/status`, { status })).data
};

export const ridersApi = {
  list: async () => (await api.get<Rider[]>("/riders")).data,
  myOrders: async () => (await api.get<Order[]>("/riders/me/orders")).data
};

export const customersApi = {
  myOrders: async () => (await api.get<Order[]>("/customers/me/orders")).data,
  cancelOrder: async (id: string) => (await api.patch<Order>(`/customers/me/orders/${id}/cancel`)).data
};

export const routesApi = {
  optimize: async (payload: { riderId: string; deliveryDate: string; orderIds?: string[] }) =>
    (await api.post<OptimizedRoute>("/routes/optimize", payload)).data,
  history: async () => (await api.get<OptimizedRoute[]>("/routes/history")).data,
  myRoutes: async () => (await api.get<OptimizedRoute[]>("/routes/my-routes")).data
};
