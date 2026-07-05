import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { asyncHandler } from '../../middleware/error.handler';
import { prisma } from '../../config/prisma';
import { AuthRequest } from '../../middleware/auth.middleware';
import { Response } from 'express';

const router = Router();
router.use(authenticate);

router.get('/', asyncHandler(async (_req: AuthRequest, res: Response) => {
  const [totalOrders, deliveredOrders, cancelledOrders, revenue] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { status: 'DELIVERED' } }),
    prisma.order.count({ where: { status: 'CANCELLED' } }),
    prisma.order.aggregate({ where: { status: 'DELIVERED' }, _sum: { price: true } }),
  ]);
  res.json({ success: true, data: { totalOrders, deliveredOrders, cancelledOrders, revenue: revenue._sum.price || 0 } });
}));

export default router;
