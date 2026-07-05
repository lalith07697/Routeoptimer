import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { asyncHandler } from '../../middleware/error.handler';
import { prisma } from '../../config/prisma';
import { AuthRequest } from '../../middleware/auth.middleware';
import { Response } from 'express';

const router = Router();
router.use(authenticate);

// GET /api/tracking/:riderId - Get rider's recent location history
router.get('/:riderId', asyncHandler(async (req: AuthRequest, res: Response) => {
  const history = await prisma.trackingHistory.findMany({
    where: { riderId: req.params.riderId },
    orderBy: { timestamp: 'desc' },
    take: 100,
  });
  res.json({ success: true, data: history });
}));

export default router;
