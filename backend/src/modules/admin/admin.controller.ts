import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma';
import { asyncHandler, AppError } from '../../middleware/error.handler';

// GET /api/admin/dashboard/stats
export const getDashboardStats = asyncHandler(async (_req: Request, res: Response) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const [
    totalOrders, todayOrders, pendingOrders, deliveredOrders, cancelledOrders,
    totalRiders, onlineRiders, totalCustomers, recentOrders, onlineRidersList,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { createdAt: { gte: today, lt: tomorrow } } }),
    prisma.order.count({ where: { status: 'PENDING' } }),
    prisma.order.count({ where: { status: 'DELIVERED', deliveredAt: { gte: today, lt: tomorrow } } }),
    prisma.order.count({ where: { status: 'CANCELLED', createdAt: { gte: today, lt: tomorrow } } }),
    prisma.rider.count(),
    prisma.rider.count({ where: { isOnline: true } }),
    prisma.customer.count(),
    prisma.order.findMany({
      take: 10,
      orderBy: { createdAt: 'desc' },
      include: { customer: { select: { name: true } }, address: true, rider: { select: { name: true } } },
    }),
    prisma.rider.findMany({
      where: { isOnline: true },
      select: { id: true, name: true, currentLat: true, currentLng: true, isAvailable: true, vehicleType: true },
    }),
  ]);

  // Revenue (sum of delivered order prices)
  const revenue = await prisma.order.aggregate({
    where: { status: 'DELIVERED', deliveredAt: { gte: today, lt: tomorrow } },
    _sum: { price: true },
  });

  res.json({
    success: true,
    data: {
      stats: {
        totalOrders, todayOrders, pendingOrders, deliveredOrders, cancelledOrders,
        totalRiders, onlineRiders, offlineRiders: totalRiders - onlineRiders,
        totalCustomers, revenue: revenue._sum.price || 0,
      },
      recentOrders,
      onlineRiders: onlineRidersList,
    },
  });
});

// POST /api/admin/riders - Create rider
export const createRider = asyncHandler(async (req: Request, res: Response) => {
  const {
    name, email, password, phone, vehicleType, vehicleNumber,
    age, licenseNumber, vehicleCapacity, experience, employmentStatus,
    dateJoined, currentAddress, avatarUrl,
  } = req.body;

  if (!name || !email || !password || !phone) {
    throw new AppError('Name, email, password and phone are required', 400);
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new AppError('Email already exists', 409);

  // Auto-generate employeeId
  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
  const riderCount = await prisma.rider.count();
  const employeeId = `EMP-${dateStr}-${String(riderCount + 1).padStart(4, '0')}`;

  // Geocode current address if provided
  let addressLat: number | undefined;
  let addressLng: number | undefined;
  if (currentAddress) {
    try {
      const { geocodeAddress } = await import('../geocoding/geocoding.service');
      const geo = await geocodeAddress(currentAddress);
      if (geo) {
        addressLat = geo.lat;
        addressLng = geo.lng;
      }
    } catch {}
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      role: 'RIDER',
      rider: {
        create: {
          employeeId,
          name,
          phone,
          vehicleType: vehicleType || 'BIKE',
          vehicleNumber,
          licenseNumber,
          vehicleCapacity: vehicleCapacity ? Number(vehicleCapacity) : undefined,
          experience: experience ? Number(experience) : undefined,
          age: age ? Number(age) : undefined,
          employmentStatus: employmentStatus || 'ACTIVE',
          dateJoined: dateJoined ? new Date(dateJoined) : new Date(),
          currentAddress,
          currentAddressLat: addressLat,
          currentAddressLng: addressLng,
          avatarUrl,
        },
      },
    },
    include: { rider: true },
  });

  res.status(201).json({ success: true, data: user.rider });
});

// GET /api/admin/riders - List all riders
export const listRiders = asyncHandler(async (_req: Request, res: Response) => {
  const riders = await prisma.rider.findMany({
    include: { user: { select: { email: true, isActive: true } }, _count: { select: { orders: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ success: true, data: riders });
});

// PATCH /api/admin/riders/:id - Update rider
export const updateRider = asyncHandler(async (req: Request, res: Response) => {
  const { name, phone, vehicleType, vehicleNumber, avatarUrl } = req.body;
  const rider = await prisma.rider.update({
    where: { id: req.params.id },
    data: { name, phone, vehicleType, vehicleNumber, avatarUrl },
  });
  res.json({ success: true, data: rider });
});

// DELETE /api/admin/riders/:id - Deactivate rider
export const deactivateRider = asyncHandler(async (req: Request, res: Response) => {
  const rider = await prisma.rider.findUnique({ where: { id: req.params.id } });
  if (!rider) throw new AppError('Rider not found', 404);
  await prisma.user.update({ where: { id: rider.userId }, data: { isActive: false } });
  res.json({ success: true, message: 'Rider deactivated' });
});

// GET /api/admin/customers - List all customers
export const listCustomers = asyncHandler(async (_req: Request, res: Response) => {
  const customers = await prisma.customer.findMany({
    include: { user: { select: { email: true, isActive: true } }, _count: { select: { orders: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ success: true, data: customers });
});

// GET /api/admin/analytics - Analytics data
export const getAnalytics = asyncHandler(async (_req: Request, res: Response) => {
  // Last 30 days orders per day
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: thirtyDaysAgo } },
    select: { createdAt: true, status: true, price: true, customerId: true, riderId: true },
  });

  // Group by day
  const ordersByDay: Record<string, number> = {};
  const revenueByDay: Record<string, number> = {};

  orders.forEach(o => {
    const day = o.createdAt.toISOString().split('T')[0];
    ordersByDay[day] = (ordersByDay[day] || 0) + 1;
    if (o.status === 'DELIVERED') {
      revenueByDay[day] = (revenueByDay[day] || 0) + (o.price || 0);
    }
  });

  // Top customers
  const customerOrderCounts: Record<string, number> = {};
  orders.forEach(o => { customerOrderCounts[o.customerId] = (customerOrderCounts[o.customerId] || 0) + 1; });

  const statusBreakdown = await prisma.order.groupBy({
    by: ['status'],
    _count: { status: true },
  });

  res.json({
    success: true,
    data: {
      ordersByDay: Object.entries(ordersByDay).map(([date, count]) => ({ date, count })),
      revenueByDay: Object.entries(revenueByDay).map(([date, revenue]) => ({ date, revenue })),
      statusBreakdown: statusBreakdown.map(s => ({ status: s.status, count: s._count.status })),
    },
  });
});
