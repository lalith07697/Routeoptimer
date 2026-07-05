import { Server as SocketIOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { logger } from '../utils/logger';

interface SocketUser {
  userId: string;
  role: string;
  profileId: string;
}

const authenticateSocket = (token: string): SocketUser | null => {
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
    return { userId: decoded.userId, role: decoded.role, profileId: decoded.profileId };
  } catch {
    return null;
  }
};

export const initializeSocket = (io: SocketIOServer): void => {
  // Authentication middleware for Socket.IO
  io.use((socket, next) => {
    const token = socket.handshake.auth.token || socket.handshake.headers['authorization']?.split(' ')[1];
    if (!token) {
      // Allow unauthenticated connections for public tracking
      return next();
    }
    const user = authenticateSocket(token);
    if (user) {
      (socket as any).user = user;
    }
    next();
  });

  io.on('connection', (socket: Socket) => {
    const user = (socket as any).user as SocketUser | undefined;
    logger.info(`Socket connected: ${socket.id} | role: ${user?.role || 'public'}`);

    // ─── Admin joins admin_room ────────────────────────────────────────────
    if (user?.role === 'ADMIN') {
      socket.join('admin_room');
      logger.info(`Admin ${user.profileId} joined admin_room`);
    }

    // ─── Rider joins their personal room ──────────────────────────────────
    if (user?.role === 'RIDER') {
      socket.join(`rider_${user.profileId}`);
      logger.info(`Rider ${user.profileId} joined their room`);
    }

    // ─── Customer joins their personal room ───────────────────────────────
    if (user?.role === 'CUSTOMER') {
      socket.join(`customer_${user.profileId}`);
      logger.info(`Customer ${user.profileId} joined their room`);
    }

    // ─── Join order tracking room ──────────────────────────────────────────
    socket.on('order:join', (orderId: string) => {
      socket.join(`order_${orderId}`);
      logger.debug(`Socket ${socket.id} joined order_${orderId}`);
    });

    socket.on('order:leave', (orderId: string) => {
      socket.leave(`order_${orderId}`);
    });

    // ─── Rider location update (from rider app) ───────────────────────────
    socket.on('rider:location', (data: { lat: number; lng: number; speed?: number; heading?: number }) => {
      if (user?.role !== 'RIDER') return;

      const locationUpdate = {
        riderId: user.profileId,
        lat: data.lat,
        lng: data.lng,
        speed: data.speed,
        heading: data.heading,
        timestamp: new Date(),
      };

      // Broadcast to admin
      io.to('admin_room').emit('rider:location_update', locationUpdate);

      // Broadcast to all sockets in the rider's active order rooms
      socket.broadcast.emit(`rider_location_${user.profileId}`, locationUpdate);
    });

    // ─── Rider status update ───────────────────────────────────────────────
    socket.on('rider:status', (data: { isOnline: boolean }) => {
      if (user?.role !== 'RIDER') return;
      io.to('admin_room').emit('rider:status_change', { riderId: user.profileId, isOnline: data.isOnline });
    });

    // ─── Disconnect ────────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      logger.info(`Socket disconnected: ${socket.id}`);
      if (user?.role === 'RIDER') {
        io.to('admin_room').emit('rider:disconnected', { riderId: user.profileId });
      }
    });

    // ─── Ping/Pong for connection health ──────────────────────────────────
    socket.on('ping', () => socket.emit('pong'));
  });
};
