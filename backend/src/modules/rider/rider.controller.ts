import { Response } from 'express';
import { prisma } from '../../config/prisma';
import { asyncHandler, AppError } from '../../middleware/error.handler';
import { AuthRequest } from '../../middleware/auth.middleware';
import { io } from '../../index';

// GET /api/rider/profile
export const getRiderProfile = asyncHandler(async (req: AuthRequest, res: Response) => {
  const rider = await prisma.rider.findUnique({
    where: { id: req.user!.id },
    include: { user: { select: { email: true } } },
  });
  if (!rider) throw new AppError('Rider not found', 404);
  res.json({ success: true, data: rider });
});

// GET /api/rider/deliveries - Today's deliveries
export const getMyDeliveries = asyncHandler(async (req: AuthRequest, res: Response) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const orders = await prisma.order.findMany({
    where: {
      riderId: req.user!.id,
      status: { in: ['RIDER_ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'NEARBY', 'DELIVERED'] },
    },
    include: { address: true, customer: { select: { name: true, phone: true } } },
    orderBy: { createdAt: 'asc' },
  });

  res.json({ success: true, data: orders });
});

// GET /api/rider/route - Get today's optimized route
export const getMyRoute = asyncHandler(async (req: AuthRequest, res: Response) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const route = await prisma.route.findFirst({
    where: {
      riderId: req.user!.id,
      date: { gte: today, lt: tomorrow },
    },
    include: {
      routeStops: {
        include: { order: { include: { address: true, customer: { select: { name: true, phone: true } } } } },
        orderBy: { stopNumber: 'asc' },
      },
    },
  });

  res.json({ success: true, data: route });
});

// PATCH /api/rider/status - Go online/offline
export const updateStatus = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { isOnline } = req.body;
  const rider = await prisma.rider.update({
    where: { id: req.user!.id },
    data: { isOnline: Boolean(isOnline), isAvailable: Boolean(isOnline) },
  });

  io.to('admin_room').emit('rider:status_change', { riderId: rider.id, isOnline: rider.isOnline });
  res.json({ success: true, data: rider });
});

// PATCH /api/rider/location - Update GPS location
export const updateLocation = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { lat, lng, speed, heading } = req.body;
  if (!lat || !lng) throw new AppError('lat and lng are required', 400);

  const rider = await prisma.rider.update({
    where: { id: req.user!.id },
    data: { currentLat: lat, currentLng: lng, lastLocationAt: new Date() },
  });

  // Store tracking history
  await prisma.trackingHistory.create({
    data: { riderId: req.user!.id, lat, lng, speed, heading },
  });

  // Broadcast to admin room and relevant customer rooms
  const locationUpdate = { riderId: rider.id, lat, lng, speed, heading, timestamp: new Date() };
  io.to('admin_room').emit('rider:location_update', locationUpdate);

  // Find active orders for this rider and notify their customers
  const activeOrders = await prisma.order.findMany({
    where: { riderId: req.user!.id, status: { in: ['PICKED_UP', 'OUT_FOR_DELIVERY', 'NEARBY'] } },
    select: { id: true },
  });

  for (const order of activeOrders) {
    io.to(`order_${order.id}`).emit('rider:location_update', locationUpdate);
  }

  res.json({ success: true });
});

// POST /api/rider/deliveries/:id/complete - Complete delivery
export const completeDelivery = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { otpCode, photoUrl } = req.body;
  const order = await prisma.order.findFirst({
    where: { id: req.params.id, riderId: req.user!.id },
    include: { routeStops: { where: { riderId: req.user!.id } } },
  });
  if (!order) throw new AppError('Order not found', 404);

  // OTP verification
  if (order.otpCode && otpCode && order.otpCode !== otpCode) {
    throw new AppError('Invalid OTP', 400);
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: { status: 'DELIVERED', deliveredAt: new Date(), otpVerified: !!otpCode, deliveryPhotoUrl: photoUrl },
  });

  // Update route stop
  if (order.routeStops[0]) {
    await prisma.routeStop.update({
      where: { id: order.routeStops[0].id },
      data: { status: 'COMPLETED', completedAt: new Date() },
    });
  }

  // Update rider delivery count
  await prisma.rider.update({ where: { id: req.user!.id }, data: { totalDeliveries: { increment: 1 } } });

  io.to('admin_room').emit('order:delivered', updated);
  io.to(`order_${order.id}`).emit('order:status', { orderId: order.id, status: 'DELIVERED' });
  // Notify customer room
  const fullOrder = await prisma.order.findUnique({ where: { id: order.id }, include: { customer: true } });
  if (fullOrder) {
    io.to(`customer_${fullOrder.customerId}`).emit('order:status_update', { orderId: order.id, status: 'DELIVERED' });
  }

  res.json({ success: true, data: updated });
});

// GET /api/rider/notifications
export const getMyNotifications = asyncHandler(async (req: AuthRequest, res: Response) => {
  const notifications = await (prisma as any).riderNotification.findMany({
    where: { riderId: req.user!.id },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });
  res.json({ success: true, data: notifications });
});

// PATCH /api/rider/notifications/:id/read
export const markNotificationRead = asyncHandler(async (req: AuthRequest, res: Response) => {
  await (prisma as any).riderNotification.update({
    where: { id: req.params.id },
    data: { isRead: true },
  });
  res.json({ success: true });
});
