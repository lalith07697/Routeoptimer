import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { getDashboardStats, createRider, listRiders, updateRider, deactivateRider, listCustomers, getAnalytics } from './admin.controller';

const router = Router();
router.use(authenticate, requireRole('ADMIN'));

router.get('/dashboard/stats', getDashboardStats);
router.get('/riders', listRiders);
router.post('/riders', createRider);
router.patch('/riders/:id', updateRider);
router.delete('/riders/:id', deactivateRider);
router.get('/customers', listCustomers);
router.get('/analytics', getAnalytics);

export default router;
