import { Request, Response } from 'express';
import { prisma } from '../../config/prisma';
import { asyncHandler, AppError } from '../../middleware/error.handler';
import { AuthRequest } from '../../middleware/auth.middleware';
import { geocodeAddress } from '../geocoding/geocoding.service';
import { sendNotification } from '../notifications/notifications.service';
import { io } from '../../index';

const generateOrderNumber = () => `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

// POST /api/orders - Create order (customer)
export const createOrder = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { productName, quantity, weightKg, price, instructions, preferredDate, preferredSlot, address } = req.body;

  if (!productName || !address) throw new AppError('Product name and delivery address are required', 400);

  // Geocode the address
  const geocoded = await geocodeAddress(
    `${address.addressLine1}, ${address.city}, ${address.state}, ${address.pincode}`
  );

  // Save address
  const savedAddress = await prisma.address.create({
    data: {
      customerId: req.user!.id,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
      lat: geocoded?.lat,
      lng: geocoded?.lng,
      isGeocoded: !!geocoded,
    },
  });

  const order = await prisma.order.create({
    data: {
      orderNumber: generateOrderNumber(),
      customerId: req.user!.id,
      addressId: savedAddress.id,
      productName,
      quantity: quantity || 1,
      weightKg: weightKg || 0.5,
      price: price || 0,
      instructions,
      preferredDate: preferredDate ? new Date(preferredDate) : null,
      preferredSlot,
      status: 'PENDING',
    },
    include: { address: true },
  });

  // Notify customer
  await sendNotification({
    customerId: req.user!.id,
    orderId: order.id,
    type: 'ORDER_CONFIRMED',
    title: 'Order Placed! 🎉',
    message: `Your order #${order.orderNumber} has been placed successfully.`,
  });

  // Broadcast to admin
  io.to('admin_room').emit('order:new', order);

  res.status(201).json({ success: true, data: order });
});

// GET /api/orders - Get customer orders
export const getMyOrders = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { status, page = 1, limit = 10 } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  const where: any = { customerId: req.user!.id };
  if (status) where.status = status;

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: { address: true, rider: { include: { user: { select: { email: true } } } }, feedback: true },
      orderBy: { createdAt: 'desc' },
      skip,
      take: Number(limit),
    }),
    prisma.order.count({ where }),
  ]);

  res.json({ success: true, data: orders, pagination: { total, page: Number(page), limit: Number(limit), pages: Math.ceil(total / Number(limit)) } });
});

// GET /api/orders/:id - Get single order
export const getOrder = asyncHandler(async (req: AuthRequest, res: Response) => {
  const order = await prisma.order.findFirst({
    where: { id: req.params.id, customerId: req.user!.id },
    include: { address: true, rider: true, routeStops: true, feedback: true },
  });
  if (!order) throw new AppError('Order not found', 404);
  res.json({ success: true, data: order });
});

// GET /api/orders/:id/track - Track order with rider location
export const trackOrder = asyncHandler(async (req: AuthRequest, res: Response) => {
  const order = await prisma.order.findFirst({
    where: { id: req.params.id, customerId: req.user!.id },
    include: {
      address: true,
      rider: { select: { id: true, name: true, phone: true, vehicleType: true, currentLat: true, currentLng: true, rating: true } },
    },
  });
  if (!order) throw new AppError('Order not found', 404);
  res.json({ success: true, data: order });
});

// PATCH /api/orders/:id/cancel - Cancel order
export const cancelOrder = asyncHandler(async (req: AuthRequest, res: Response) => {
  const order = await prisma.order.findFirst({ where: { id: req.params.id, customerId: req.user!.id } });
  if (!order) throw new AppError('Order not found', 404);
  if (!['PENDING', 'CONFIRMED', 'PACKED'].includes(order.status)) {
    throw new AppError('Order cannot be cancelled at this stage', 400);
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: { status: 'CANCELLED' },
  });

  io.to('admin_room').emit('order:cancelled', updated);
  res.json({ success: true, data: updated });
});

// POST /api/orders/:id/rate - Rate delivery
export const rateOrder = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { rating, comment, riderRating } = req.body;
  const order = await prisma.order.findFirst({
    where: { id: req.params.id, customerId: req.user!.id, status: 'DELIVERED' },
  });
  if (!order) throw new AppError('Order not found or not yet delivered', 404);

  const feedback = await prisma.feedback.upsert({
    where: { orderId: order.id },
    create: { customerId: req.user!.id, orderId: order.id, rating, comment, riderRating },
    update: { rating, comment, riderRating },
  });

  res.json({ success: true, data: feedback });
});

// ─── Admin Order Management ────────────────────────────────────────────────────

// GET /api/orders/admin/all - Admin get all orders
export const adminGetAllOrders = asyncHandler(async (req: Request, res: Response) => {
  const { status, search, page = 1, limit = 20, date } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  const where: any = {};
  if (status) where.status = status;
  if (date) {
    const d = new Date(date as string);
    where.preferredDate = { gte: d, lt: new Date(d.getTime() + 86400000) };
  }
  if (search) {
    where.OR = [
      { orderNumber: { contains: search as string } },
      { productName: { contains: search as string } },
      { customer: { name: { contains: search as string } } },
    ];
  }

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: { customer: true, rider: true, address: true },
      orderBy: { createdAt: 'desc' },
      skip,
      take: Number(limit),
    }),
    prisma.order.count({ where }),
  ]);

  res.json({ success: true, data: orders, pagination: { total, page: Number(page), limit: Number(limit), pages: Math.ceil(total / Number(limit)) } });
});

// PATCH /api/orders/admin/:id/status - Update order status
export const adminUpdateOrderStatus = asyncHandler(async (req: Request, res: Response) => {
  const { status } = req.body;
  const order = await prisma.order.update({
    where: { id: req.params.id },
    data: { status, ...(status === 'DELIVERED' ? { deliveredAt: new Date() } : {}) },
    include: { customer: true },
  });

  // Notify customer
  const notifMap: Record<string, { title: string; message: string }> = {
    CONFIRMED: { title: 'Order Confirmed ✅', message: `Order #${order.orderNumber} is confirmed.` },
    PACKED: { title: 'Order Packed 📦', message: `Your order #${order.orderNumber} is being packed.` },
    RIDER_ASSIGNED: { title: 'Rider Assigned 🛵', message: `A rider has been assigned to your order.` },
    OUT_FOR_DELIVERY: { title: 'Out for Delivery 🚴', message: `Your order is on the way!` },
    NEARBY: { title: 'Almost There! 📍', message: `Your rider is nearby. Please be ready.` },
    DELIVERED: { title: 'Delivered! 🎉', message: `Your order #${order.orderNumber} has been delivered.` },
  };

  if (notifMap[status]) {
    await sendNotification({
      customerId: order.customerId,
      orderId: order.id,
      type: status,
      ...notifMap[status],
    });
  }

  io.to('admin_room').emit('order:updated', order);
  io.to(`order_${order.id}`).emit('order:status', { orderId: order.id, status });
  // Notify customer room for real-time dashboard update
  io.to(`customer_${order.customerId}`).emit('order:status_update', { orderId: order.id, status });

  res.json({ success: true, data: order });
});

// PATCH /api/orders/admin/:id/assign - Assign rider
export const adminAssignRider = asyncHandler(async (req: Request, res: Response) => {
  const { riderId } = req.body;

  const rider = await prisma.rider.findUnique({ where: { id: riderId } });
  if (!rider) throw new AppError('Rider not found', 404);

  const order = await prisma.order.update({
    where: { id: req.params.id },
    data: { riderId, status: 'RIDER_ASSIGNED' },
    include: { customer: true, rider: true, address: true },
  });

  await sendNotification({
    customerId: order.customerId,
    orderId: order.id,
    type: 'RIDER_ASSIGNED',
    title: 'Rider Assigned 🛵',
    message: `${rider.name} has been assigned to deliver your order.`,
  });

  // Create rider notification
  await (prisma as any).riderNotification.create({
    data: {
      riderId,
      orderId: order.id,
      type: 'ORDER_ASSIGNED',
      title: 'New Delivery Assigned 📦',
      message: `Delivery to ${order.address?.addressLine1}, ${order.address?.city} has been assigned to you.`,
    },
  });

  io.to('admin_room').emit('order:updated', order);
  io.to(`order_${order.id}`).emit('order:status', { orderId: order.id, status: 'RIDER_ASSIGNED', rider });
  // Notify rider with full order details
  io.to(`rider_${riderId}`).emit('order:assigned', {
    ...order,
    riderNotification: {
      title: 'New Delivery Assigned 📦',
      message: `Deliver to ${order.address?.addressLine1}, ${order.address?.city}`,
    },
  });
  // Notify customer room
  io.to(`customer_${order.customerId}`).emit('order:status_update', { orderId: order.id, status: 'RIDER_ASSIGNED' });

  res.json({ success: true, data: order });
});
