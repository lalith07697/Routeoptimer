import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Package, Clock, CheckCircle, Plus, MapPin, X, Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../store/auth.store';

const orderSchema = z.object({
  productName: z.string().min(1, 'Product name required'),
  quantity: z.number().min(1).default(1),
  weightKg: z.number().min(0.1).default(0.5),
  price: z.number().min(0).default(0),
  instructions: z.string().optional(),
  preferredSlot: z.enum(['MORNING', 'AFTERNOON', 'EVENING']).default('MORNING'),
  address: z.object({
    addressLine1: z.string().min(5, 'Address required'),
    addressLine2: z.string().optional(),
    city: z.string().min(2, 'City required'),
    state: z.string().min(2, 'State required'),
    pincode: z.string().min(6, 'Valid pincode required'),
  }),
});
type OrderFormData = z.infer<typeof orderSchema>;

const statusBadge: Record<string, string> = {
  PENDING: 'badge-orange', CONFIRMED: 'badge-blue', PACKED: 'badge-blue',
  RIDER_ASSIGNED: 'badge-purple', PICKED_UP: 'badge-purple', OUT_FOR_DELIVERY: 'badge-purple',
  NEARBY: 'badge-orange', DELIVERED: 'badge-green', CANCELLED: 'badge-red',
};

const statusIcon: Record<string, string> = {
  PENDING: '⏳', CONFIRMED: '✅', PACKED: '📦', RIDER_ASSIGNED: '🛵',
  PICKED_UP: '🚴', OUT_FOR_DELIVERY: '🚀', NEARBY: '📍', DELIVERED: '🎉',
  CANCELLED: '❌', FAILED: '⚠️',
};

export default function CustomerDashboard() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [geocoding, setGeocoding] = useState(false);

  const { data: ordersData } = useQuery({
    queryKey: ['my-orders'],
    queryFn: () => api.get('/orders/my', { params: { limit: 6 } }).then(r => r.data.data),
    refetchInterval: 30000,
  });

  const { register, handleSubmit, watch, setValue, formState: { errors }, reset } = useForm<OrderFormData>({
    resolver: zodResolver(orderSchema),
    defaultValues: { quantity: 1, weightKg: 0.5, price: 0, preferredSlot: 'MORNING' },
  });

  const orderMutation = useMutation({
    mutationFn: (data: OrderFormData) => api.post('/orders', data),
    onSuccess: () => {
      toast.success('Order placed successfully! 🎉');
      queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      setShowOrderForm(false);
      reset();
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to place order'),
  });

  const activeOrders = (ordersData || []).filter((o: any) => !['DELIVERED', 'CANCELLED', 'FAILED', 'RETURNED'].includes(o.status));
  const pastOrders = (ordersData || []).filter((o: any) => ['DELIVERED', 'CANCELLED', 'FAILED', 'RETURNED'].includes(o.status));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Hello, {user?.name?.split(' ')[0]}! 👋
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Track your orders and deliveries</p>
        </div>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setShowOrderForm(true)}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-pink-600 text-white font-semibold shadow-sm"
        >
          <Plus size={18} /> New Order
        </motion.button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Active Orders', value: activeOrders.length, icon: Clock, color: 'text-orange-500', bg: 'bg-orange-500/10' },
          { label: 'Total Orders', value: (ordersData || []).length, icon: Package, color: 'text-blue-500', bg: 'bg-blue-500/10' },
          { label: 'Delivered', value: pastOrders.filter((o: any) => o.status === 'DELIVERED').length, icon: CheckCircle, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
        ].map((stat, i) => (
          <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }} className="card p-5">
            <div className={`w-10 h-10 rounded-xl ${stat.bg} flex items-center justify-center mb-3`}>
              <stat.icon size={20} className={stat.color} />
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{stat.value}</p>
            <p className="text-slate-500 text-xs mt-1">{stat.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Active Orders */}
      {activeOrders.length > 0 && (
        <div>
          <h2 className="font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" /> Active Orders
          </h2>
          <div className="grid md:grid-cols-2 gap-4">
            {activeOrders.map((order: any, i: number) => (
              <motion.div key={order.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="card-hover p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-mono text-xs text-slate-400">{order.orderNumber}</p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{order.productName}</p>
                    <p className="text-slate-400 text-sm flex items-center gap-1 mt-1">
                      <MapPin size={12} /> {order.address?.addressLine1}, {order.address?.city}
                    </p>
                  </div>
                  <span className="text-2xl">{statusIcon[order.status] || '📦'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={`badge ${statusBadge[order.status] || 'badge-gray'}`}>
                    {order.status.replace(/_/g, ' ')}
                  </span>
                  {['RIDER_ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'NEARBY'].includes(order.status) && (
                    <button
                      onClick={() => navigate(`/customer/track/${order.id}`)}
                      className="text-blue-600 dark:text-blue-400 text-xs font-medium hover:underline flex items-center gap-1"
                    >
                      <MapPin size={12} /> Track Live
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Past Orders */}
      {pastOrders.length > 0 && (
        <div>
          <h2 className="font-semibold text-slate-900 dark:text-white mb-3">Recent History</h2>
          <div className="card overflow-hidden">
            {pastOrders.slice(0, 4).map((order: any) => (
              <div key={order.id} className="flex items-center justify-between p-4 border-b border-slate-50 dark:border-slate-800 last:border-0">
                <div className="flex items-center gap-3">
                  <span className="text-xl">{statusIcon[order.status] || '📦'}</span>
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white text-sm">{order.productName}</p>
                    <p className="text-slate-400 text-xs">{new Date(order.createdAt).toLocaleDateString('en-IN')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {order.price > 0 && <span className="text-slate-700 dark:text-slate-300 text-sm font-medium">₹{order.price}</span>}
                  <span className={`badge ${statusBadge[order.status] || 'badge-gray'}`}>{order.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeOrders.length === 0 && pastOrders.length === 0 && (
        <div className="card p-12 text-center">
          <Package size={48} className="mx-auto text-slate-300 dark:text-slate-600 mb-4" />
          <p className="text-slate-600 dark:text-slate-400 font-medium">No orders yet</p>
          <p className="text-slate-400 text-sm mt-1 mb-6">Place your first order to get started</p>
          <button onClick={() => setShowOrderForm(true)} className="btn-primary">Place First Order</button>
        </div>
      )}

      {/* New Order Modal */}
      {showOrderForm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="card w-full max-w-lg my-4"
          >
            <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">New Delivery Order</h3>
              <button onClick={() => setShowOrderForm(false)} className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit(d => orderMutation.mutate(d))} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Product Name *</label>
                  <input {...register('productName')} className="input py-2.5" placeholder="e.g. Laptop Stand" />
                  {errors.productName && <p className="text-red-500 text-xs mt-1">{errors.productName.message}</p>}
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Quantity</label>
                  <input {...register('quantity', { valueAsNumber: true })} type="number" min="1" className="input py-2.5" />
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Weight (kg)</label>
                  <input {...register('weightKg', { valueAsNumber: true })} type="number" step="0.1" min="0.1" className="input py-2.5" />
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Price (₹)</label>
                  <input {...register('price', { valueAsNumber: true })} type="number" min="0" className="input py-2.5" />
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Time Slot</label>
                  <select {...register('preferredSlot')} className="input py-2.5">
                    <option value="MORNING">Morning (9-12)</option>
                    <option value="AFTERNOON">Afternoon (12-5)</option>
                    <option value="EVENING">Evening (5-9)</option>
                  </select>
                </div>
              </div>

              <div className="col-span-2">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Instructions (optional)</label>
                <textarea {...register('instructions')} className="input py-2.5 h-16 resize-none" placeholder="Leave at door, ring bell..." />
              </div>

              <div className="pt-2">
                <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                  <MapPin size={14} /> Delivery Address
                </h4>
                <div className="space-y-3">
                  <div>
                    <input {...register('address.addressLine1')} className="input py-2.5" placeholder="Address Line 1 *" />
                    {errors.address?.addressLine1 && <p className="text-red-500 text-xs mt-1">{errors.address.addressLine1.message}</p>}
                  </div>
                  <input {...register('address.addressLine2')} className="input py-2.5" placeholder="Address Line 2 (optional)" />
                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-1">
                      <input {...register('address.city')} className="input py-2.5" placeholder="City *" />
                      {errors.address?.city && <p className="text-red-500 text-xs mt-1">{errors.address.city.message}</p>}
                    </div>
                    <div>
                      <input {...register('address.state')} className="input py-2.5" placeholder="State *" />
                    </div>
                    <div>
                      <input {...register('address.pincode')} className="input py-2.5" placeholder="Pincode *" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowOrderForm(false)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={orderMutation.isPending} className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-pink-600 text-white font-semibold disabled:opacity-50 flex items-center justify-center gap-2">
                  {orderMutation.isPending ? <><Loader2 size={16} className="animate-spin" /> Placing...</> : 'Place Order 🚀'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
