import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Search, Filter, RefreshCw, Package, Truck, ChevronLeft, ChevronRight, X } from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

const ORDER_STATUSES = ['PENDING','CONFIRMED','PACKED','READY_FOR_PICKUP','RIDER_ASSIGNED','PICKED_UP','OUT_FOR_DELIVERY','NEARBY','DELIVERED','CANCELLED','FAILED','RETURNED'];

const statusBadge: Record<string, string> = {
  PENDING: 'badge-orange', CONFIRMED: 'badge-blue', PACKED: 'badge-blue',
  RIDER_ASSIGNED: 'badge-purple', PICKED_UP: 'badge-purple', OUT_FOR_DELIVERY: 'badge-purple',
  NEARBY: 'badge-blue', DELIVERED: 'badge-green', CANCELLED: 'badge-red',
  FAILED: 'badge-red', RETURNED: 'badge-gray', READY_FOR_PICKUP: 'badge-orange',
};

export default function AdminOrders() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [newStatus, setNewStatus] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-orders', search, statusFilter, page],
    queryFn: () => api.get('/orders/admin/all', { params: { search, status: statusFilter || undefined, page, limit: 15 } }).then(r => r.data),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/orders/admin/${id}/status`, { status }),
    onSuccess: () => {
      toast.success('Status updated');
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      setSelectedOrder(null);
    },
    onError: () => toast.error('Failed to update status'),
  });

  const { data: ridersData } = useQuery({
    queryKey: ['admin-riders'],
    queryFn: () => api.get('/admin/riders').then(r => r.data.data),
  });

  const assignRiderMutation = useMutation({
    mutationFn: ({ orderId, riderId }: { orderId: string; riderId: string }) => api.patch(`/orders/admin/${orderId}/assign`, { riderId }),
    onSuccess: () => {
      toast.success('Rider assigned successfully!');
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      setSelectedOrder(null);
    },
    onError: () => toast.error('Failed to assign rider'),
  });

  const orders = data?.data || [];
  const pagination = data?.pagination || {};

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Orders</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">{pagination.total || 0} total orders</p>
        </div>
        <button onClick={() => refetch()} className="btn-secondary flex items-center gap-2">
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9 py-2"
            placeholder="Search orders, customers..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <select
          className="input py-2 w-auto min-w-36"
          value={statusFilter}
          onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
        >
          <option value="">All Statuses</option>
          {ORDER_STATUSES.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-slate-400">Loading orders...</div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center">
            <Package size={48} className="mx-auto text-slate-300 dark:text-slate-600 mb-4" />
            <p className="text-slate-400">No orders found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-700">
                  {['Order #', 'Customer', 'Product', 'Status', 'Rider', 'Created', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {orders.map((order: any, i: number) => (
                  <motion.tr
                    key={order.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.02 }}
                    className="border-b border-slate-50 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">{order.orderNumber}</span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 dark:text-white text-sm">{order.customer?.name}</p>
                      <p className="text-slate-400 text-xs">{order.address?.city}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400 text-sm">{order.productName}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${statusBadge[order.status] || 'badge-gray'}`}>
                        {order.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400 text-sm">
                      {order.rider?.name || <span className="text-slate-300 dark:text-slate-600">Unassigned</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-400 text-xs">
                      {new Date(order.createdAt).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => { setSelectedOrder(order); setNewStatus(order.status); }}
                        className="text-blue-600 dark:text-blue-400 hover:underline text-xs font-medium"
                      >
                        Manage
                      </button>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="p-4 flex items-center justify-between border-t border-slate-100 dark:border-slate-700">
            <p className="text-sm text-slate-500">
              Page {pagination.page} of {pagination.pages}
            </p>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="btn-secondary py-1.5 px-3 disabled:opacity-40">
                <ChevronLeft size={16} />
              </button>
              <button disabled={page >= pagination.pages} onClick={() => setPage(p => p + 1)} className="btn-secondary py-1.5 px-3 disabled:opacity-40">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="card w-full max-w-lg p-6 max-h-screen overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">Manage Order</h3>
              <button onClick={() => setSelectedOrder(null)} className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center">
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-xs text-slate-400 font-medium uppercase mb-1">Order</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-white">{selectedOrder.orderNumber}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400 font-medium uppercase mb-1">Customer</p>
                <p className="text-slate-900 dark:text-white">{selectedOrder.customer?.name}</p>
                <p className="text-slate-400 text-sm">{selectedOrder.address?.addressLine1}, {selectedOrder.address?.city}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400 font-medium uppercase mb-2">Update Status</p>
                <select
                  value={newStatus}
                  onChange={e => setNewStatus(e.target.value)}
                  className="input py-2"
                >
                  {ORDER_STATUSES.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
                </select>
                <button
                  onClick={() => updateStatusMutation.mutate({ id: selectedOrder.id, status: newStatus })}
                  disabled={updateStatusMutation.isPending}
                  className="btn-primary w-full mt-3"
                >
                  {updateStatusMutation.isPending ? 'Updating...' : 'Update Status'}
                </button>
              </div>

              <div>
                <p className="text-xs text-slate-400 font-medium uppercase mb-2">Assign Rider</p>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {(ridersData || []).filter((r: any) => r.isOnline).map((rider: any) => (
                    <button
                      key={rider.id}
                      onClick={() => assignRiderMutation.mutate({ orderId: selectedOrder.id, riderId: rider.id })}
                      className="w-full flex items-center gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left"
                    >
                      <div className="w-2 h-2 rounded-full bg-emerald-500" />
                      <div>
                        <p className="font-medium text-slate-900 dark:text-white text-sm">{rider.name}</p>
                        <p className="text-slate-400 text-xs">{rider.vehicleType} • ⭐ {rider.rating?.toFixed(1)}</p>
                      </div>
                    </button>
                  ))}
                  {!(ridersData || []).some((r: any) => r.isOnline) && (
                    <p className="text-slate-400 text-sm text-center py-3">No riders online</p>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
