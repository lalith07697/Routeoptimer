import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { optimizeRoute, generateRoute, getRoutes } from './routes.controller';

const router = Router();
router.use(authenticate);

router.post('/optimize', requireRole('ADMIN'), optimizeRoute);
router.post('/generate', requireRole('ADMIN'), generateRoute);
router.get('/', requireRole('ADMIN'), getRoutes);

export default router;
