import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { getRiderProfile, getMyDeliveries, getMyRoute, updateStatus, updateLocation, completeDelivery, getMyNotifications, markNotificationRead } from './rider.controller';

const router = Router();
router.use(authenticate, requireRole('RIDER'));

router.get('/profile', getRiderProfile);
router.get('/deliveries', getMyDeliveries);
router.get('/route', getMyRoute);
router.patch('/status', updateStatus);
router.patch('/location', updateLocation);
router.post('/deliveries/:id/complete', completeDelivery);
router.get('/notifications', getMyNotifications);
router.patch('/notifications/:id/read', markNotificationRead);

export default router;
