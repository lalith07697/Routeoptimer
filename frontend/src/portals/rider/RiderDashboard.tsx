import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import {
  Navigation, Package, CheckCircle, Clock, Wifi, WifiOff, Star, MapPin, Phone,
  AlertTriangle, Truck, Route, Timer, Target, ChevronRight, RefreshCw
} from 'lucide-react';
import api from '../../services/api';
import { useAuthStore } from '../../store/auth.store';
import toast from 'react-hot-toast';
import { io as socketIO, Socket } from 'socket.io-client';
import { useRouteOptimization, type OptimizedRoute } from '../../hooks/useRouteOptimization';
import { DeliveryCompleteModal } from '../../components/DeliveryCompleteModal';
import { NotificationBell } from '../../components/ui/NotificationBell';

const BACKEND_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';

// Fix Leaflet icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const warehousePos = { lat: 12.9716, lng: 77.5946 };

const warehouseIcon = L.divIcon({
  html: `<div style="width:36px;height:36px;border-radius:10px;background:linear-gradient(135deg,#2563eb,#7c3aed);display:flex;align-items:center;justify-content:center;border:3px solid white;box-shadow:0 2px 10px rgba(0,0,0,0.3);font-size:18px">🏢</div>`,
  className: '', iconSize: [36, 36], iconAnchor: [18, 18],
});

const customerIcon = (stopNum: number) => L.divIcon({
  html: `<div style="width:30px;height:30px;border-radius:50%;background:#3b82f6;display:flex;align-items:center;justify-content:center;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);color:white;font-size:12px;font-weight:bold">${stopNum}</div>`,
  className: '', iconSize: [30, 30], iconAnchor: [15, 15],
});

const completedIcon = L.divIcon({
  html: `<div style="width:26px;height:26px;border-radius:50%;background:#22c55e;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.2);font-size:13px">✓</div>`,
  className: '', iconSize: [26, 26], iconAnchor: [13, 13],
});

const riderIcon = L.divIcon({
  html: `<div style="position:relative;width:42px;height:42px"><div style="position:absolute;inset:0;border-radius:50%;background:#22c55e;opacity:0.25;animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite"></div><div style="position:absolute;inset:4px;border-radius:50%;background:linear-gradient(135deg,#22c55e,#16a34a);display:flex;align-items:center;justify-content:center;border:2.5px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.35);font-size:18px">🛵</div></div>`,
  className: '', iconSize: [42, 42], iconAnchor: [21, 21],
});

function RecenterMap({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => { map.setView([lat, lng], 14); }, [lat, lng]);
  return null;
}

const statusBadge: Record<string, string> = {
  RIDER_ASSIGNED: 'badge-purple', PICKED_UP: 'badge-blue', OUT_FOR_DELIVERY: 'badge-blue',
  NEARBY: 'badge-orange', DELIVERED: 'badge-green', CANCELLED: 'badge-red',
};

export default function RiderDashboard() {
  const { user, accessToken } = useAuthStore();
  const queryClient = useQueryClient();
  const { optimize } = useRouteOptimization();

  const [isOnline, setIsOnline] = useState(false);
  const [currentPos, setCurrentPos] = useState<{ lat: number; lng: number } | null>(null);
  const [optimizedRoute, setOptimizedRoute] = useState<OptimizedRoute | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'pending' | 'completed' | 'cancelled'>('all');
  const [completeModal, setCompleteModal] = useState<{ id: string; orderNumber: string; customerName: string; hasOtp: boolean } | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const locationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: profile } = useQuery({
    queryKey: ['rider-profile'],
    queryFn: () => api.get('/rider/profile').then(r => r.data.data),
  });

  const { data: deliveries = [], refetch: refetchDeliveries } = useQuery({
    queryKey: ['rider-deliveries'],
    queryFn: () => api.get('/rider/deliveries').then(r => r.data.data),
    refetchInterval: 60000,
  });

  const statusMutation = useMutation({
    mutationFn: (online: boolean) => api.patch('/rider/status', { isOnline: online }),
    onSuccess: (_, online) => {
      setIsOnline(online);
      toast.success(online ? '🟢 You are now Online!' : '🔴 You are now Offline');
      if (online) startLocationTracking();
      else stopLocationTracking();
    },
  });

  const completeMutation = useMutation({
    mutationFn: ({ id, otpCode, photoUrl }: { id: string; otpCode?: string; photoUrl?: string }) =>
      api.post(`/rider/deliveries/${id}/complete`, { otpCode, photoUrl }),
    onSuccess: () => {
      toast.success('Delivery completed! 🎉');
      setCompleteModal(null);
      queryClient.invalidateQueries({ queryKey: ['rider-deliveries'] });
    },
    onError: (err: any) => { throw new Error(err.response?.data?.message || 'Failed'); },
  });

  // Route optimization
  const runOptimize = async (dels: any[]) => {
    const pending = dels.filter(d =>
      ['RIDER_ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'NEARBY'].includes(d.status) &&
      d.address?.lat && d.address?.lng
    );
    if (pending.length === 0) { setOptimizedRoute(null); return; }
    setIsOptimizing(true);
    try {
      const stops = pending.map(d => ({
        id: d.id,
        lat: d.address.lat,
        lng: d.address.lng,
        orderId: d.id,
        customerName: d.customer?.name || '',
        address: `${d.address.addressLine1}, ${d.address.city}`,
        status: d.status,
      }));
      const result = await optimize(currentPos || warehousePos, stops);
      setOptimizedRoute(result);
    } catch {}
    setIsOptimizing(false);
  };

  useEffect(() => {
    if (deliveries.length > 0) runOptimize(deliveries);
  }, [deliveries, currentPos]);

  // Socket setup
  useEffect(() => {
    if (!accessToken) return;
    const socket = socketIO(BACKEND_URL, { auth: { token: accessToken }, transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('order:assigned', (order: any) => {
      toast.success(`New delivery assigned! 📦 ${order.address?.city || ''}`, { duration: 6000 });
      refetchDeliveries();
    });

    return () => {
      socket.disconnect();
      stopLocationTracking();
    };
  }, [accessToken]);

  useEffect(() => {
    if (profile?.isOnline) setIsOnline(true);
  }, [profile]);

  const startLocationTracking = () => {
    if (!navigator.geolocation) return;
    locationIntervalRef.current = setInterval(() => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude: lat, longitude: lng } = pos.coords;
          setCurrentPos({ lat, lng });
          api.patch('/rider/location', { lat, lng, speed: pos.coords.speed }).catch(() => {});
          socketRef.current?.emit('rider:location', { lat, lng });
        },
        () => {
          // Simulated position near warehouse for demo
          const lat = warehousePos.lat + (Math.random() - 0.5) * 0.06;
          const lng = warehousePos.lng + (Math.random() - 0.5) * 0.06;
          setCurrentPos({ lat, lng });
          api.patch('/rider/location', { lat, lng }).catch(() => {});
        }
      );
    }, 10000);
  };

  const stopLocationTracking = () => {
    if (locationIntervalRef.current) clearInterval(locationIntervalRef.current);
  };

  // Filter deliveries
  const filteredDeliveries = (deliveries as any[]).filter((d: any) => {
    if (activeFilter === 'pending') return ['RIDER_ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'NEARBY'].includes(d.status);
    if (activeFilter === 'completed') return d.status === 'DELIVERED';
    if (activeFilter === 'cancelled') return d.status === 'CANCELLED';
    return true;
  });

  const pendingDeliveries = (deliveries as any[]).filter((d: any) =>
    ['RIDER_ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'NEARBY'].includes(d.status)
  );
  const completedDeliveries = (deliveries as any[]).filter((d: any) => d.status === 'DELIVERED');

  const currentStop = optimizedRoute?.stops[0];
  const nextStop = optimizedRoute?.stops[1];
  const completedStops = optimizedRoute?.stops.filter(s => s.status === 'DELIVERED') || [];
  const remainingStops = optimizedRoute?.stops.filter(s => s.status !== 'DELIVERED') || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Dashboard</h1>
          <p className="text-slate-500 text-sm mt-1">
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <NotificationBell endpoint="/rider/notifications" />
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => statusMutation.mutate(!isOnline)}
            disabled={statusMutation.isPending}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold transition-all text-sm ${
              isOnline
                ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
            }`}
          >
            {isOnline ? <Wifi size={16} /> : <WifiOff size={16} />}
            {isOnline ? 'Online' : 'Go Online'}
          </motion.button>
        </div>
      </div>

      {/* Rider Info Card */}
      {profile && (
        <div className="card p-5 flex items-center gap-4">
          <div className="relative flex-shrink-0">
            {profile.avatarUrl ? (
              <img src={profile.avatarUrl} alt={profile.name} className="w-16 h-16 rounded-2xl object-cover" />
            ) : (
              <div className="w-16 h-16 rounded-2xl gradient-brand flex items-center justify-center text-white text-2xl font-bold">
                {profile.name?.charAt(0).toUpperCase()}
              </div>
            )}
            <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white dark:border-slate-800 ${isOnline ? 'bg-emerald-500' : 'bg-slate-300'}`} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-slate-900 dark:text-white">{profile.name}</p>
            <p className="text-slate-500 text-xs mt-0.5">{profile.employeeId || 'No Employee ID'}</p>
            <div className="flex items-center gap-3 mt-2">
              <span className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
                <Truck size={11} /> {profile.vehicleType}
              </span>
              <span className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
                <Star size={11} className="text-yellow-500 fill-yellow-500" /> {profile.rating?.toFixed(1)}
              </span>
              <span className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
                <Package size={11} /> {profile.totalDeliveries} done
              </span>
            </div>
          </div>
          {profile.vehicleNumber && (
            <span className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 text-sm font-mono text-slate-700 dark:text-slate-300">
              {profile.vehicleNumber}
            </span>
          )}
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Today's Orders", value: (deliveries as any[]).length, icon: Package, color: 'text-blue-500', bg: 'bg-blue-500/10' },
          { label: 'Pending', value: pendingDeliveries.length, icon: Clock, color: 'text-orange-500', bg: 'bg-orange-500/10' },
          { label: 'Completed', value: completedDeliveries.length, icon: CheckCircle, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
          { label: 'Rating', value: profile?.rating?.toFixed(1) || '5.0', icon: Star, color: 'text-yellow-500', bg: 'bg-yellow-500/10' },
        ].map((card, i) => (
          <motion.div key={card.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="card p-5">
            <div className={`w-10 h-10 rounded-xl ${card.bg} flex items-center justify-center mb-3`}>
              <card.icon size={20} className={card.color} />
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{card.value}</p>
            <p className="text-slate-500 text-xs mt-1">{card.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Route Info Panel */}
      {optimizedRoute && optimizedRoute.stops.length > 0 && (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Route size={18} className="text-blue-500" /> Route Summary
            </h2>
            {isOptimizing ? (
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <RefreshCw size={12} className="animate-spin" /> Optimizing...
              </span>
            ) : (
              <span className="badge badge-green text-xs">Optimized</span>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Total Distance', value: `${optimizedRoute.totalDistanceKm.toFixed(1)} km`, icon: Navigation, color: 'text-blue-500' },
              { label: 'Est. Time', value: `${optimizedRoute.totalMinutes} min`, icon: Timer, color: 'text-orange-500' },
              { label: 'Remaining', value: `${remainingStops.length} stops`, icon: Target, color: 'text-purple-500' },
              { label: 'Completed', value: `${completedStops.length} stops`, icon: CheckCircle, color: 'text-emerald-500' },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                <item.icon size={16} className={item.color} />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.value}</p>
                  <p className="text-xs text-slate-500">{item.label}</p>
                </div>
              </div>
            ))}
          </div>
          {(currentStop || nextStop) && (
            <div className="mt-3 flex gap-3">
              {currentStop && (
                <div className="flex-1 p-3 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800">
                  <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-1">Current Stop</p>
                  <p className="text-sm font-semibold text-blue-900 dark:text-blue-100 truncate">{currentStop.customerName}</p>
                  <p className="text-xs text-blue-700 dark:text-blue-300 truncate">{currentStop.address}</p>
                </div>
              )}
              {nextStop && (
                <div className="flex-1 p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <p className="text-xs font-medium text-slate-500 mb-1">Next Stop</p>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{nextStop.customerName}</p>
                  <p className="text-xs text-slate-500 truncate">{nextStop.address}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Map + Deliveries */}
      <div className="grid lg:grid-cols-5 gap-6">
        {/* Route Map */}
        <div className="lg:col-span-3 card overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
            <h2 className="font-semibold flex items-center gap-2">
              <Navigation size={18} className="text-emerald-500" />
              {optimizedRoute && optimizedRoute.stops.length > 1 ? 'Optimized Route' : "Today's Route"}
            </h2>
            {optimizedRoute && (
              <span className="text-xs text-slate-500">
                {optimizedRoute.stops.length} stops · {optimizedRoute.totalDistanceKm.toFixed(1)} km
              </span>
            )}
          </div>
          <div style={{ height: '400px' }}>
            <MapContainer center={currentPos || warehousePos} zoom={13} style={{ height: '100%', width: '100%' }}>
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='© OpenStreetMap' />
              {currentPos && <RecenterMap lat={currentPos.lat} lng={currentPos.lng} />}

              {/* Warehouse */}
              <Marker position={[warehousePos.lat, warehousePos.lng]} icon={warehouseIcon}>
                <Popup><b>🏢 Warehouse</b><br />Starting Point</Popup>
              </Marker>

              {/* Rider current position */}
              {currentPos && (
                <Marker position={[currentPos.lat, currentPos.lng]} icon={riderIcon}>
                  <Popup>📍 Your location</Popup>
                </Marker>
              )}

              {/* Route polyline from OSRM */}
              {optimizedRoute && optimizedRoute.polyline.length > 1 && (
                <Polyline
                  positions={optimizedRoute.polyline}
                  pathOptions={{ color: '#22c55e', weight: 4, opacity: 0.85, dashArray: undefined }}
                />
              )}

              {/* Delivery stops */}
              {optimizedRoute?.stops.map((stop, i) => (
                <Marker
                  key={stop.id}
                  position={[stop.lat, stop.lng]}
                  icon={stop.status === 'DELIVERED' ? completedIcon : customerIcon(i + 1)}
                >
                  <Popup>
                    <b>Stop #{i + 1}</b><br />
                    {stop.customerName}<br />
                    {stop.address}<br />
                    {stop.status === 'DELIVERED' ? '✅ Completed' : '📦 Pending'}
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </div>

        {/* Deliveries List */}
        <div className="lg:col-span-2 card overflow-hidden">
          {/* Filter tabs */}
          <div className="p-4 border-b border-slate-100 dark:border-slate-700">
            <div className="flex gap-1">
              {(['all', 'pending', 'completed', 'cancelled'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setActiveFilter(f)}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium transition-all ${
                    activeFilter === f
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-y-auto" style={{ maxHeight: '400px' }}>
            {filteredDeliveries.length === 0 ? (
              <div className="p-8 text-center">
                <CheckCircle size={40} className="mx-auto text-emerald-400 mb-3" />
                <p className="text-slate-500 text-sm font-medium">
                  {activeFilter === 'pending' ? 'No pending deliveries' :
                   activeFilter === 'completed' ? 'No completed deliveries' :
                   'No deliveries today'}
                </p>
              </div>
            ) : (
              filteredDeliveries.map((delivery: any, i: number) => (
                <motion.div
                  key={delivery.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.04 }}
                  className="p-4 border-b border-slate-50 dark:border-slate-800 last:border-0"
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {optimizedRoute && (
                          <span className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                            {(optimizedRoute.stops.findIndex(s => s.id === delivery.id) + 1) || i + 1}
                          </span>
                        )}
                        <p className="font-medium text-slate-900 dark:text-white text-sm truncate">{delivery.customer?.name}</p>
                      </div>
                      <p className="text-slate-400 text-xs mt-1 ml-7 flex items-center gap-1 truncate">
                        <MapPin size={10} /> {delivery.address?.addressLine1}, {delivery.address?.city}
                      </p>
                      <p className="text-slate-500 text-xs ml-7">{delivery.productName}</p>
                    </div>
                    <span className={`badge ${statusBadge[delivery.status] || 'badge-gray'} shrink-0`}>
                      {delivery.status?.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="flex gap-2 ml-7">
                    <a
                      href={`tel:${delivery.customer?.phone}`}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                    >
                      <Phone size={11} /> Call
                    </a>
                    {['RIDER_ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'NEARBY'].includes(delivery.status) && (
                      <button
                        onClick={() => setCompleteModal({
                          id: delivery.id,
                          orderNumber: delivery.orderNumber,
                          customerName: delivery.customer?.name || '',
                          hasOtp: !!delivery.otpCode,
                        })}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 text-white text-xs hover:bg-emerald-600 transition-colors"
                      >
                        <CheckCircle size={11} /> Complete
                      </button>
                    )}
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Delivery Complete Modal */}
      {completeModal && (
        <DeliveryCompleteModal
          orderId={completeModal.id}
          orderNumber={completeModal.orderNumber}
          customerName={completeModal.customerName}
          hasOtp={completeModal.hasOtp}
          onConfirm={async (data) => {
            await completeMutation.mutateAsync({ id: completeModal.id, ...data });
          }}
          onClose={() => setCompleteModal(null)}
        />
      )}
    </div>
  );
}
