import { prisma } from '../../config/prisma';
import { io } from '../../index';

interface NotificationPayload {
  customerId: string;
  orderId?: string;
  type: string;
  title: string;
  message: string;
}

export const sendNotification = async (payload: NotificationPayload): Promise<void> => {
  const notification = await prisma.notification.create({
    data: {
      customerId: payload.customerId,
      orderId: payload.orderId,
      type: payload.type,
      title: payload.title,
      message: payload.message,
    },
  });

  // Emit real-time notification to customer's room
  io.to(`customer_${payload.customerId}`).emit('notification:new', notification);
  if (payload.orderId) {
    io.to(`order_${payload.orderId}`).emit('notification:new', notification);
  }
};
