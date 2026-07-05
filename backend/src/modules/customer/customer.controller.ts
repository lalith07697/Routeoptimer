import { Response } from 'express';
import { prisma } from '../../config/prisma';
import { asyncHandler, AppError } from '../../middleware/error.handler';
import { AuthRequest } from '../../middleware/auth.middleware';

// GET /api/customer/profile
export const getProfile = asyncHandler(async (req: AuthRequest, res: Response) => {
  const customer = await prisma.customer.findUnique({
    where: { id: req.user!.id },
    include: { user: { select: { email: true } }, addresses: true },
  });
  if (!customer) throw new AppError('Customer not found', 404);
  res.json({ success: true, data: customer });
});

// PATCH /api/customer/profile
export const updateProfile = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { name, phone, avatarUrl } = req.body;
  const customer = await prisma.customer.update({
    where: { id: req.user!.id },
    data: { name, phone, avatarUrl },
  });
  res.json({ success: true, data: customer });
});

// GET /api/customer/addresses
export const getAddresses = asyncHandler(async (req: AuthRequest, res: Response) => {
  const addresses = await prisma.address.findMany({
    where: { customerId: req.user!.id },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ success: true, data: addresses });
});

// POST /api/customer/addresses
export const addAddress = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { label, addressLine1, addressLine2, city, state, pincode, lat, lng } = req.body;
  const address = await prisma.address.create({
    data: {
      customerId: req.user!.id,
      label,
      addressLine1,
      addressLine2,
      city,
      state,
      pincode,
      lat,
      lng,
      isGeocoded: !!(lat && lng),
    },
  });
  res.status(201).json({ success: true, data: address });
});

// GET /api/customer/notifications
export const getNotifications = asyncHandler(async (req: AuthRequest, res: Response) => {
  const notifications = await prisma.notification.findMany({
    where: { customerId: req.user!.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  const unreadCount = await prisma.notification.count({ where: { customerId: req.user!.id, isRead: false } });
  res.json({ success: true, data: notifications, unreadCount });
});

// PATCH /api/customer/notifications/read-all
export const markAllNotificationsRead = asyncHandler(async (req: AuthRequest, res: Response) => {
  await prisma.notification.updateMany({
    where: { customerId: req.user!.id, isRead: false },
    data: { isRead: true },
  });
  res.json({ success: true, message: 'All notifications marked as read' });
});
