import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Package, Truck, Users, DollarSign, Clock, CheckCircle,
  TrendingUp, Wifi, X, MapPin, Bell
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { io as socketIO, Socket } from 'socket.io-client';
import api from '../../services/api';
import { useAuthStore } from '../../store/auth.store';
import toast from 'react-hot-toast';

const BACKEND_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';

// Fix default marker icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const riderIcon = L.divIcon({
  html: `<div style="width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,#22c55e,#16a34a);display:flex;align-items:center;justify-content:center;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);font-size:16px">🛵</div>`,
  className: '',
  iconSize: [34, 34],
  iconAnchor: [17, 17],
});

const customerMapIcon = L.divIcon({
  html: `<div style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#f97316,#ec4899);display:flex;align-items:center;justify-content:center;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);font-size:13px">📦</div>`,
  className: '',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const warehouseIcon = L.divIcon({
  html: `<div style="width:36px;height:36px;border-radius:10px;background:linear-gradient(135deg,#2563eb,#7c3aed);display:flex;align-items:center;justify-content:center;border:3px solid white;box-shadow:0 2px 10px rgba(0,0,0,0.3);font-size:18px">🏢</div>`,
  className: '',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

const formatCurrency = (n: number) => `₹${n.toLocaleString('en-IN')}`;

const statCards = [
  { key: 'todayOrders', label: "Today's Orders", icon: Package, color: 'from-blue-500 to-blue-600', text: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/20' },
  { key: 'pendingOrders', label: 'Pending', icon: Clock, color: 'from-orange-500 to-orange-600', text: 'text-orange-600 dark:text-orange-400', bg: 'bg-orange-50 dark:bg-orange-900/20' },
  { key: 'deliveredOrders', label: 'Delivered Today', icon: CheckCircle, color: 'from-emerald-500 to-emerald-600', text: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-900/20' },
  { key: 'onlineRiders', label: 'Online Riders', icon: Wifi, color: 'from-purple-500 to-purple-600', text: 'text-purple-600 dark:text-purple-400', bg: 'bg-purple-50 dark:bg-purple-900/20' },
  { key: 'totalCustomers', label: 'Customers', icon: Users, color: 'from-pink-500 to-pink-600', text: 'text-pink-600 dark:text-pink-400', bg: 'bg-pink-50 dark:bg-pink-900/20' },
  { key: 'revenue', label: "Today's Revenue", icon: DollarSign, color: 'from-teal-500 to-teal-600', text: 'text-teal-600 dark:text-teal-400', bg: 'bg-teal-50 dark:bg-teal-900/20', format: formatCurrency },
];

const statusBadge: Record<string, string> = {
  PENDING: 'badge-orange', CONFIRMED: 'badge-blue', PACKED: 'badge-blue',
  RIDER_ASSIGNED: 'badge-purple', PICKED_UP: 'badge-purple', OUT_FOR_DELIVERY: 'badge-purple',
  NEARBY: 'badge-blue', DELIVERED: 'badge-green', CANCELLED: 'badge-red',
  FAILED: 'badge-red', RETURNED: 'badge-gray',
};

interface LiveNotif {
  id: string;
  type: 'new_order' | 'delivered' | 'rider_online' | 'rider_offline';
  title: string;
  message: string;
  time: Date;
}

export default function AdminDashboard() {
  const { accessToken } = useAuthStore();
  const queryClient = useQueryClient();
  const socketRef = useRef<Socket | null>(null);
  const [liveRiders, setLiveRiders] = useState<Record<string, { lat: number; lng: number }>>({});
  const [liveOrders, setLiveOrders] = useState<any[]>([]);
  const [liveNotifs, setLiveNotifs] = useState<LiveNotif[]>([]);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => api.get('/admin/dashboard/stats').then(r => r.data.data),
    refetchInterval: 60000,
  });

  // Socket connection
  useEffect(() => {
    if (!accessToken) return;

    const socket = socketIO(BACKEND_URL, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    // New order arrived
    socket.on('order:new', (order: any) => {
      const notif: LiveNotif = {
        id: order.id,
        type: 'new_order',
        title: '🆕 New Order',
        message: `${order.customer?.name || 'Customer'} · ${order.productName} · ${order.address?.city || ''}`,
        time: new Date(),
      };
      setLiveNotifs(prev => [notif, ...prev].slice(0, 10));
      setLiveOrders(prev => [order, ...prev].slice(0, 15));

      toast.success(`New order from ${order.customer?.name || 'Customer'}!`, {
        icon: '📦',
        duration: 5000,
      });

      // Update pending count in cached stats
      queryClient.setQueryData(['admin-stats'], (old: any) => {
        if (!old) return old;
        return {
          ...old,
          stats: {
            ...old.stats,
            pendingOrders: (old.stats?.pendingOrders || 0) + 1,
            todayOrders: (old.stats?.todayOrders || 0) + 1,
          },
        };
      });
    });

    // Order updated
    socket.on('order:updated', (order: any) => {
      setLiveOrders(prev => {
        const idx = prev.findIndex(o => o.id === order.id);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = order;
          return updated;
        }
        return [order, ...prev].slice(0, 15);
      });

      if (order.status === 'DELIVERED') {
        toast.success(`Order ${order.orderNumber} delivered! ✅`, { duration: 4000 });
        queryClient.setQueryData(['admin-stats'], (old: any) => {
          if (!old) return old;
          return {
            ...old,
            stats: {
              ...old.stats,
              deliveredOrders: (old.stats?.deliveredOrders || 0) + 1,
              pendingOrders: Math.max(0, (old.stats?.pendingOrders || 0) - 1),
            },
          };
        });
      }
    });

    // Rider location update
    socket.on('rider:location_update', (data: { riderId: string; lat: number; lng: number }) => {
      setLiveRiders(prev => ({ ...prev, [data.riderId]: { lat: data.lat, lng: data.lng } }));
    });

    // Rider status
    socket.on('rider:status_change', (data: { riderId: string; isOnline: boolean }) => {
      const notif: LiveNotif = {
        id: `rider-${data.riderId}-${Date.now()}`,
        type: data.isOnline ? 'rider_online' : 'rider_offline',
        title: data.isOnline ? '🟢 Rider Online' : '🔴 Rider Offline',
        message: `Rider ${data.riderId.slice(0, 8)}... is now ${data.isOnline ? 'online' : 'offline'}`,
        time: new Date(),
      };
      setLiveNotifs(prev => [notif, ...prev].slice(0, 10));
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    });

    socket.on('order:delivered', () => {
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    });

    return () => { socket.disconnect(); };
  }, [accessToken]);

  const stats = data?.stats || {};
  const recentOrders = liveOrders.length > 0 ? liveOrders : (data?.recentOrders || []);
  const onlineRiders = data?.onlineRiders || [];

  // Pending order delivery locations for map
  const deliveryLocations = recentOrders.filter(
    (o: any) => !['DELIVERED', 'CANCELLED'].includes(o.status) && o.address?.lat && o.address?.lng
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="card p-5 h-28 shimmer" />
          ))}
        </div>
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 card h-96 shimmer" />
          <div className="lg:col-span-2 card h-96 shimmer" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Dashboard</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {liveNotifs.length > 0 && (
            <button
              onClick={() => setLiveNotifs([])}
              className="relative w-9 h-9 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500"
            >
              <Bell size={18} />
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 rounded-full text-white text-[10px] font-bold flex items-center justify-center">
                {liveNotifs.length > 9 ? '9+' : liveNotifs.length}
              </span>
            </button>
          )}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-emerald-700 dark:text-emerald-400 text-xs font-medium">Live</span>
          </div>
        </div>
      </div>

      {/* Live notifications strip */}
      <AnimatePresence>
        {liveNotifs.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
              {liveNotifs.slice(0, 4).map((n, i) => (
                <motion.div
                  key={n.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className={`flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border ${
                    n.type === 'new_order'
                      ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                      : n.type === 'delivered'
                      ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <span>{n.title}</span>
                  <span className="opacity-70">·</span>
                  <span className="opacity-70 truncate max-w-32">{n.message}</span>
                </motion.div>
              ))}
              {liveNotifs.length > 4 && (
                <span className="flex-shrink-0 text-slate-400 text-xs">+{liveNotifs.length - 4} more</span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {statCards.map((card, i) => (
          <motion.div
            key={card.key}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="card p-5 group hover:shadow-md transition-shadow"
          >
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.color} flex items-center justify-center mb-3 shadow-sm`}>
              <card.icon size={20} className="text-white" />
            </div>
            <motion.p
              className={`text-2xl font-bold ${card.text}`}
              key={stats[card.key]}
              initial={{ scale: 1.1 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.2 }}
            >
              {card.format ? card.format(stats[card.key] || 0) : (stats[card.key] ?? '—')}
            </motion.p>
            <p className="text-slate-500 dark:text-slate-400 text-xs mt-1 font-medium">{card.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Map + Recent Orders */}
      <div className="grid lg:grid-cols-5 gap-6">
        {/* Live Map */}
        <div className="lg:col-span-3 card overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Truck size={18} className="text-blue-500" /> Live Map
            </h2>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> Riders</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500 inline-block" /> Deliveries</span>
            </div>
          </div>
          <div style={{ height: '380px' }}>
            <MapContainer center={[12.9716, 77.5946]} zoom={12} style={{ height: '100%', width: '100%' }}>
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              />
              {/* Warehouse */}
              <Marker position={[12.9716, 77.5946]} icon={warehouseIcon}>
                <Popup><b>🏢 Warehouse</b><br />Central Distribution Center</Popup>
              </Marker>

              {/* Online Riders (from DB + live updates) */}
              {onlineRiders.map((rider: any) => {
                const livePos = liveRiders[rider.id];
                const lat = livePos?.lat ?? rider.currentLat;
                const lng = livePos?.lng ?? rider.currentLng;
                if (!lat || !lng) return null;
                return (
                  <Marker key={rider.id} position={[lat, lng]} icon={riderIcon}>
                    <Popup>
                      <b>🛵 {rider.name}</b><br />
                      {rider.vehicleType}<br />
                      <span className={rider.isAvailable ? 'text-green-600' : 'text-orange-600'}>
                        {rider.isAvailable ? '✓ Available' : '● Busy'}
                      </span>
                    </Popup>
                  </Marker>
                );
              })}

              {/* Customer delivery locations */}
              {deliveryLocations.map((order: any) => (
                <Marker key={order.id} position={[order.address.lat, order.address.lng]} icon={customerMapIcon}>
                  <Popup>
                    <b>📦 {order.customer?.name}</b><br />
                    {order.productName}<br />
                    {order.address.addressLine1}<br />
                    <span className="text-xs opacity-70">{order.orderNumber}</span>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </div>

        {/* Recent Orders */}
        <div className="lg:col-span-2 card overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Package size={18} className="text-blue-500" /> Recent Orders
            </h2>
            {liveOrders.length > 0 && (
              <span className="badge badge-blue text-xs">Live</span>
            )}
          </div>
          <div className="overflow-y-auto" style={{ maxHeight: '380px' }}>
            {recentOrders.length === 0 ? (
              <div className="p-8 text-center">
                <Package size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-3" />
                <p className="text-slate-400 text-sm">No orders yet today</p>
              </div>
            ) : (
              recentOrders.map((order: any) => (
                <motion.div
                  key={order.id}
                  layout
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="p-4 border-b border-slate-50 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-white text-sm truncate">{order.orderNumber}</p>
                      <p className="text-slate-500 dark:text-slate-400 text-xs truncate">{order.customer?.name}</p>
                      <p className="text-slate-400 dark:text-slate-500 text-xs truncate flex items-center gap-1 mt-0.5">
                        <MapPin size={10} /> {order.address?.addressLine1}, {order.address?.city}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className={`badge ${statusBadge[order.status] || 'badge-gray'}`}>
                        {order.status?.replace(/_/g, ' ')}
                      </span>
                      <p className="text-xs text-slate-400 mt-1">
                        {new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
