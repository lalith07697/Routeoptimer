import { OrderStatus, Role } from "../constants.js";
import { prisma } from "../config/prisma.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";

export const myOrders = asyncHandler(async (req, res) => {
  const customer = await prisma.customer.findUnique({ where: { userId: req.user!.id } });
  if (!customer) return res.json([]);

  const orders = await prisma.order.findMany({
    where: { customerId: customer.id },
    orderBy: { createdAt: "desc" }
  });
  res.json(orders);
});

export const cancelMyOrder = asyncHandler(async (req, res) => {
  const customer = await prisma.customer.findUnique({ where: { userId: req.user!.id } });
  if (!customer) throw new HttpError(404, "Customer profile not found");

  const order = await prisma.order.findFirst({ where: { id: req.params.id, customerId: customer.id } });
  if (!order) throw new HttpError(404, "Order not found");
  if (![OrderStatus.pending, OrderStatus.confirmed, OrderStatus.packed].includes(order.status as never)) {
    throw new HttpError(400, "Order can no longer be cancelled");
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: { status: OrderStatus.cancelled, cancelledAt: new Date() }
  });
  res.json(updated);
});

export const customerProfile = asyncHandler(async (req, res) => {
  if (req.user?.role !== Role.customer) throw new HttpError(403, "Customer access required");
  const customer = await prisma.customer.findUnique({
    where: { userId: req.user.id },
    include: { user: { select: { id: true, name: true, email: true } }, addresses: true }
  });
  res.json(customer);
});
