import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import {
  createOrder, getMyOrders, getOrder, trackOrder, cancelOrder, rateOrder,
  adminGetAllOrders, adminUpdateOrderStatus, adminAssignRider,
} from './orders.controller';

const router = Router();
router.use(authenticate);

// Customer routes
router.post('/', requireRole('CUSTOMER'), createOrder);
router.get('/my', requireRole('CUSTOMER'), getMyOrders);
router.get('/my/:id', requireRole('CUSTOMER'), getOrder);
router.get('/my/:id/track', requireRole('CUSTOMER'), trackOrder);
router.patch('/my/:id/cancel', requireRole('CUSTOMER'), cancelOrder);
router.post('/my/:id/rate', requireRole('CUSTOMER'), rateOrder);

// Admin routes
router.get('/admin/all', requireRole('ADMIN'), adminGetAllOrders);
router.patch('/admin/:id/status', requireRole('ADMIN'), adminUpdateOrderStatus);
router.patch('/admin/:id/assign', requireRole('ADMIN'), adminAssignRider);

export default router;
