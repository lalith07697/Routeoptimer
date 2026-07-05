import { prisma } from "../config/prisma.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

export const listRiders = asyncHandler(async (_req, res) => {
  const riders = await prisma.rider.findMany({
    include: { user: { select: { id: true, name: true, email: true, role: true } } },
    orderBy: { createdAt: "desc" }
  });
  res.json(riders);
});

export const myAssignedOrders = asyncHandler(async (req, res) => {
  const rider = await prisma.rider.findUnique({ where: { userId: req.user!.id } });
  if (!rider) return res.json([]);

  const orders = await prisma.order.findMany({
    where: { riderId: rider.id },
    orderBy: [{ deliveryDate: "asc" }, { updatedAt: "desc" }]
  });
  res.json(orders);
});
