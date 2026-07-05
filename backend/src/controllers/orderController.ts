import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { OrderStatus, Role, orderStatuses } from "../constants.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { geocodeAddress } from "../services/geocodeService.js";
import { dayRange } from "../utils/date.js";
import { HttpError } from "../utils/httpError.js";

const createOrderSchema = z.object({
  customerName: z.string().min(2),
  productName: z.string().min(2),
  quantity: z.coerce.number().int().positive().default(1),
  weightKg: z.coerce.number().min(0).default(0),
  address: z.string().min(5),
  latitude: z.coerce.number().optional(),
  longitude: z.coerce.number().optional(),
  deliveryInstructions: z.string().optional(),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  preferredTimeSlot: z.string().optional()
});

const listQuerySchema = z.object({
  search: z.string().optional(),
  status: z.enum(orderStatuses).optional(),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
});

const assignSchema = z.object({
  riderId: z.string().min(1)
});

const statusSchema = z.object({
  status: z.enum(orderStatuses)
});

const idParamSchema = z.object({ id: z.string().min(1) });

export const createOrder = asyncHandler(async (req, res) => {
  const payload = createOrderSchema.parse(req.body);
  const customer =
    req.user?.role === Role.customer
      ? await prisma.customer.findUnique({ where: { userId: req.user.id } })
      : null;
  const coordinates =
    payload.latitude !== undefined && payload.longitude !== undefined
      ? { latitude: payload.latitude, longitude: payload.longitude }
      : await geocodeAddress(payload.address);

  const order = await prisma.order.create({
    data: {
      customerId: customer?.id,
      customerName: payload.customerName,
      productName: payload.productName,
      quantity: payload.quantity,
      weightKg: payload.weightKg,
      address: payload.address,
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
      deliveryInstructions: payload.deliveryInstructions,
      preferredTimeSlot: payload.preferredTimeSlot,
      deliveryDate: new Date(`${payload.deliveryDate}T00:00:00.000Z`)
    }
  });

  res.status(201).json(order);
});

export const listOrders = asyncHandler(async (req, res) => {
  const query = listQuerySchema.parse(req.query);
  const orders = await prisma.order.findMany({
    where: {
      ...(query.status ? { status: query.status } : {}),
      ...(query.deliveryDate ? { deliveryDate: dayRange(query.deliveryDate) } : {}),
      ...(query.search
        ? {
            OR: [
              { customerName: { contains: query.search } },
              { productName: { contains: query.search } },
              { address: { contains: query.search } }
            ]
          }
        : {})
    },
    include: { rider: { include: { user: { select: { name: true, email: true } } } } },
    orderBy: { deliveryDate: "desc" }
  });

  res.json(orders);
});

export const getOrdersByDate = asyncHandler(async (req, res) => {
  const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(req.params.date);
  const orders = await prisma.order.findMany({
    where: { deliveryDate: dayRange(date) },
    orderBy: { createdAt: "desc" }
  });
  res.json(orders);
});

export const assignOrder = asyncHandler(async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const { riderId } = assignSchema.parse(req.body);
  const rider = await prisma.rider.findUnique({ where: { id: riderId } });
  if (!rider) throw new HttpError(404, "Rider not found");

  const order = await prisma.order.update({
    where: { id },
    data: { riderId, status: OrderStatus.rider_assigned }
  });

  res.json(order);
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const { status } = statusSchema.parse(req.body);
  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) throw new HttpError(404, "Order not found");

  if (req.user?.role === Role.rider) {
    const rider = await prisma.rider.findUnique({ where: { userId: req.user.id } });
    if (!rider || order.riderId !== rider.id) throw new HttpError(403, "This order is not assigned to you");
  }

  const updated = await prisma.order.update({ where: { id }, data: { status } });
  res.json(updated);
});
