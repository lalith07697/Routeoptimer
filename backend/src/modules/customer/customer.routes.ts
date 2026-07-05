import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { getProfile, updateProfile, getAddresses, addAddress, getNotifications, markAllNotificationsRead } from './customer.controller';

const router = Router();
router.use(authenticate, requireRole('CUSTOMER'));

router.get('/profile', getProfile);
router.patch('/profile', updateProfile);
router.get('/addresses', getAddresses);
router.post('/addresses', addAddress);
router.get('/notifications', getNotifications);
router.patch('/notifications/read-all', markAllNotificationsRead);

export default router;
