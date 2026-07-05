import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Package, MapPin, Clock, CheckCircle, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import toast from 'react-hot-toast';

const statusBadge: Record<string, string> = {
  PENDING: 'badge-orange', CONFIRMED: 'badge-blue', PACKED: 'badge-blue',
  RIDER_ASSIGNED: 'badge-purple', PICKED_UP: 'badge-purple', OUT_FOR_DELIVERY: 'badge-purple',
  NEARBY: 'badge-orange', DELIVERED: 'badge-green', CANCELLED: 'badge-red',
};

const statusTimeline = ['PENDING','CONFIRMED','PACKED','RIDER_ASSIGNED','PICKED_UP','OUT_FOR_DELIVERY','DELIVERED'];

export default function CustomerOrders() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: orders, isLoading } = useQuery({
    queryKey: ['my-orders-all'],
    queryFn: () => api.get('/orders/my', { params: { limit: 50 } }).then(r => r.data.data),
    refetchInterval: 30000,
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/orders/my/${id}/cancel`),
    onSuccess: () => {
      toast.success('Order cancelled');
      queryClient.invalidateQueries({ queryKey: ['my-orders-all'] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Cannot cancel order'),
  });

  if (isLoading) {
    return <div className="space-y-4">{[1,2,3].map(i => <div key={i} className="card p-6 h-32 shimmer" />)}</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Orders</h1>
        <p className="text-slate-500 text-sm mt-1">{(orders || []).length} orders total</p>
      </div>

      {(!orders || orders.length === 0) ? (
        <div className="card p-12 text-center">
          <Package size={48} className="mx-auto text-slate-300 dark:text-slate-600 mb-4" />
          <p className="text-slate-600 dark:text-slate-400 font-medium">No orders yet</p>
          <button onClick={() => navigate('/customer/dashboard')} className="btn-primary mt-4">Place an Order</button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order: any, i: number) => (
            <motion.div key={order.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} className="card p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <p className="font-mono text-xs text-slate-400">{order.orderNumber}</p>
                    <span className={`badge ${statusBadge[order.status] || 'badge-gray'}`}>
                      {order.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="font-semibold text-slate-900 dark:text-white">{order.productName}</p>
                  <p className="text-slate-500 text-sm flex items-center gap-1 mt-1">
                    <MapPin size={12} /> {order.address?.addressLine1}, {order.address?.city}
                  </p>
                </div>
                <div className="text-right">
                  {order.price > 0 && <p className="font-bold text-slate-900 dark:text-white">₹{order.price.toLocaleString('en-IN')}</p>}
                  <p className="text-slate-400 text-xs mt-1">{new Date(order.createdAt).toLocaleDateString('en-IN')}</p>
                </div>
              </div>

              {/* Status Timeline */}
              {!['CANCELLED', 'FAILED', 'RETURNED'].includes(order.status) && (
                <div className="flex items-center gap-0 mb-4 overflow-x-auto">
                  {statusTimeline.map((s, idx) => {
                    const currentIdx = statusTimeline.indexOf(order.status);
                    const isDone = idx <= currentIdx;
                    return (
                      <div key={s} className="flex items-center shrink-0">
                        <div className={`w-2 h-2 rounded-full transition-all ${isDone ? 'bg-orange-500' : 'bg-slate-200 dark:bg-slate-700'}`} />
                        {idx < statusTimeline.length - 1 && (
                          <div className={`w-8 h-0.5 transition-all ${idx < currentIdx ? 'bg-orange-500' : 'bg-slate-200 dark:bg-slate-700'}`} />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2">
                {['RIDER_ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'NEARBY'].includes(order.status) && (
                  <button
                    onClick={() => navigate(`/customer/track/${order.id}`)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-pink-600 text-white text-sm font-medium"
                  >
                    <MapPin size={14} /> Track Live
                  </button>
                )}
                {['PENDING', 'CONFIRMED', 'PACKED'].includes(order.status) && (
                  <button
                    onClick={() => cancelMutation.mutate(order.id)}
                    disabled={cancelMutation.isPending}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm font-medium hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors"
                  >
                    <XCircle size={14} /> Cancel
                  </button>
                )}
                {order.status === 'DELIVERED' && !order.feedback && (
                  <button className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-sm font-medium">
                    ⭐ Rate Delivery
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
