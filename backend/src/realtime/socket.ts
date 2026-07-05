import type { Server as HttpServer } from "http";
import { Server } from "socket.io";
import { env } from "../config/env.js";

export type RiderLocationEvent = {
  riderId: string;
  orderId?: string;
  latitude: number;
  longitude: number;
  speedKph?: number;
  heading?: number;
  createdAt: string;
};

let io: Server | null = null;

export function attachRealtime(httpServer: HttpServer) {
  io = new Server(httpServer, {
    cors: { origin: env.CORS_ORIGIN, credentials: true }
  });

  io.on("connection", (socket) => {
    socket.on("join-admin", () => socket.join("admins"));
    socket.on("join-order", (orderId: string) => socket.join(`order:${orderId}`));
    socket.on("leave-order", (orderId: string) => socket.leave(`order:${orderId}`));
  });

  return io;
}

export function broadcastRiderLocation(event: RiderLocationEvent) {
  if (!io) return;
  io.to("admins").emit("rider:location", event);
  if (event.orderId) io.to(`order:${event.orderId}`).emit("rider:location", event);
}
