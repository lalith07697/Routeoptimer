import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, MapPin, Truck, Phone, Clock, Star, CheckCircle, Package, Navigation } from 'lucide-react';
import { io as socketIO, Socket } from 'socket.io-client';
import api from '../../services/api';

const BACKEND_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';

// Fix Leaflet icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const riderIcon = (isNearby: boolean) => L.divIcon({
  html: `<div style="position:relative;width:40px;height:40px">
    <div style="position:absolute;inset:0;border-radius:50%;background:${isNearby ? '#f59e0b' : '#22c55e'};opacity:0.25;animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite"></div>
    <div style="position:absolute;inset:4px;border-radius:50%;background:${isNearby ? 'linear-gradient(135deg,#f59e0b,#d97706)' : 'linear-gradient(135deg,#22c55e,#16a34a)'};display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);font-size:17px">🛵</div>
  </div>`,
  className: '', iconSize: [40, 40], iconAnchor: [20, 20],
});

const destIcon = L.divIcon({
  html: `<div style="width:32px;height:32px;border-radius:50%;background:linear-gradient(135deg,#f97316,#ec4899);display:flex;align-items:center;justify-content:center;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);font-size:15px">🏠</div>`,
  className: '', iconSize: [32, 32], iconAnchor: [16, 32],
});

const STATUS_TIMELINE = [
  { key: 'PENDING', label: 'Ordered', icon: Package },
  { key: 'CONFIRMED', label: 'Confirmed', icon: CheckCircle },
  { key: 'PACKED', label: 'Packed', icon: Package },
  { key: 'RIDER_ASSIGNED', label: 'Rider Assigned', icon: Truck },
  { key: 'PICKED_UP', label: 'Picked Up', icon: Navigation },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', icon: Navigation },
  { key: 'NEARBY', label: 'Nearby', icon: MapPin },
  { key: 'DELIVERED', label: 'Delivered', icon: CheckCircle },
];

function MapUpdater({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => { map.setView(center, 14, { animate: true }); }, [center[0], center[1]]);
  return null;
}

export default function CustomerTrack() {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [riderPos, setRiderPos] = useState<{ lat: number; lng: number } | null>(null);
  const [routePolyline, setRoutePolyline] = useState<[number, number][]>([]);
  const socketRef = useRef<Socket | null>(null);

  const { data: orderData, refetch } = useQuery({
    queryKey: ['track-order', orderId],
    queryFn: () => api.get(`/orders/my/${orderId}/track`).then(r => r.data.data),
    refetchInterval: 20000,
  });

  const order = orderData;
  const rider = order?.rider;
  const isNearby = order?.status === 'NEARBY';
  const isDelivered = order?.status === 'DELIVERED';

  // Init rider position from DB
  useEffect(() => {
    if (rider?.currentLat && rider?.currentLng && !riderPos) {
      setRiderPos({ lat: rider.currentLat, lng: rider.currentLng });
    }
  }, [rider]);

  // Socket for live updates
  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    const socket = socketIO(BACKEND_URL, { auth: { token }, transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.emit('order:join', orderId);

    // Listen for rider location
    socket.on('rider:location_update', (data: { riderId: string; lat: number; lng: number }) => {
      if (rider && data.riderId === rider.id) {
        const newPos = { lat: data.lat, lng: data.lng };
        setRiderPos(newPos);
        // Update polyline tip
        if (deliveryPos) {
          setRoutePolyline([[newPos.lat, newPos.lng], [deliveryPos.lat, deliveryPos.lng]]);
        }
      }
    });

    // Listen for status updates
    socket.on('order:status', (data: { orderId: string; status: string }) => {
      if (data.orderId === orderId) {
        refetch();
        queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      }
    });

    socket.on('order:status_update', (data: { orderId: string; status: string }) => {
      if (data.orderId === orderId) {
        refetch();
      }
    });

    return () => {
      socket.emit('order:leave', orderId);
      socket.disconnect();
    };
  }, [orderId, rider?.id]);

  const deliveryPos = order?.address?.lat && order?.address?.lng
    ? { lat: order.address.lat, lng: order.address.lng }
    : null;

  const mapCenter: [number, number] = riderPos
    ? [riderPos.lat, riderPos.lng]
    : deliveryPos
    ? [deliveryPos.lat, deliveryPos.lng]
    : [12.9716, 77.5946];

  const currentStatusIndex = STATUS_TIMELINE.findIndex(s => s.key === order?.status);

  if (!order) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <div className="w-10 h-10 border-3 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" style={{ borderWidth: '3px' }} />
        <p className="text-slate-400 text-sm">Loading tracking info...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="w-9 h-9 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors"
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="font-bold text-slate-900 dark:text-white">Live Tracking</h1>
          <p className="text-slate-500 text-xs font-mono">{order.orderNumber}</p>
        </div>
        <div className="ml-auto">
          <span className={`badge ${isDelivered ? 'badge-green' : isNearby ? 'badge-orange' : 'badge-blue'}`}>
            {order.status?.replace(/_/g, ' ')}
          </span>
        </div>
      </div>

      {/* Nearby alert */}
      <AnimatePresence>
        {isNearby && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center text-xl flex-shrink-0">📍</div>
            <div>
              <p className="font-semibold text-amber-800 dark:text-amber-300">Your rider is nearby!</p>
              <p className="text-amber-700 dark:text-amber-400 text-sm">Please be ready to receive your delivery.</p>
            </div>
          </motion.div>
        )}
        {isDelivered && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-xl flex-shrink-0">🎉</div>
            <div>
              <p className="font-semibold text-emerald-800 dark:text-emerald-300">Order Delivered!</p>
              <p className="text-emerald-700 dark:text-emerald-400 text-sm">Your package has been delivered successfully.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Status Timeline */}
      <div className="card p-5">
        <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-4">Delivery Progress</h3>
        <div className="relative">
          {/* Progress line */}
          <div className="absolute left-3.5 top-0 bottom-0 w-0.5 bg-slate-100 dark:bg-slate-700" />
          <div
            className="absolute left-3.5 top-0 w-0.5 bg-emerald-500 transition-all duration-1000"
            style={{
              height: currentStatusIndex >= 0
                ? `${Math.min(100, (currentStatusIndex / (STATUS_TIMELINE.length - 1)) * 100)}%`
                : '0%',
            }}
          />

          <div className="space-y-3">
            {STATUS_TIMELINE.map((step, i) => {
              const isCompleted = i <= currentStatusIndex;
              const isCurrent = i === currentStatusIndex;
              return (
                <div key={step.key} className="flex items-center gap-3 relative">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center z-10 flex-shrink-0 transition-all duration-300 ${
                    isCompleted
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-400'
                  } ${isCurrent ? 'ring-4 ring-emerald-500/20' : ''}`}>
                    {isCompleted ? <CheckCircle size={14} /> : <step.icon size={12} />}
                  </div>
                  <span className={`text-sm transition-colors ${
                    isCurrent
                      ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                      : isCompleted
                      ? 'text-slate-700 dark:text-slate-300'
                      : 'text-slate-400'
                  }`}>
                    {step.label}
                    {isCurrent && <span className="ml-2 text-xs opacity-60">← Current</span>}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Map */}
      <div className="card overflow-hidden" style={{ height: '360px' }}>
        <MapContainer center={mapCenter} zoom={14} style={{ height: '100%', width: '100%' }}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='© OpenStreetMap' />
          <MapUpdater center={mapCenter} />

          {riderPos && (
            <Marker position={[riderPos.lat, riderPos.lng]} icon={riderIcon(isNearby)}>
              <Popup><b>🛵 {rider?.name}</b><br />{rider?.vehicleType}<br />⭐ {rider?.rating?.toFixed(1)}</Popup>
            </Marker>
          )}

          {deliveryPos && (
            <Marker position={[deliveryPos.lat, deliveryPos.lng]} icon={destIcon}>
              <Popup><b>🏠 Your Address</b><br />{order.address?.addressLine1}</Popup>
            </Marker>
          )}

          {riderPos && deliveryPos && (
            <Polyline
              positions={[[riderPos.lat, riderPos.lng], [deliveryPos.lat, deliveryPos.lng]]}
              pathOptions={{ color: isNearby ? '#f59e0b' : '#22c55e', weight: 3, opacity: 0.7, dashArray: '8 5' }}
            />
          )}
        </MapContainer>
      </div>

      {/* Rider + Order Info */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Rider Card */}
        <div className="card p-5">
          <h3 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Truck size={16} className="text-emerald-500" /> Your Rider
          </h3>
          {rider ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl gradient-success flex items-center justify-center text-white font-bold text-lg">
                  {rider.name?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{rider.name}</p>
                  <div className="flex items-center gap-1">
                    <Star size={12} className="text-yellow-500 fill-yellow-500" />
                    <span className="text-slate-500 text-xs">{rider.rating?.toFixed(1)} rating</span>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <p className="text-xs text-slate-400 mb-0.5">Vehicle</p>
                  <p className="font-medium text-slate-900 dark:text-white text-xs">{rider.vehicleType}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <p className="text-xs text-slate-400 mb-0.5">Vehicle No.</p>
                  <p className="font-mono font-medium text-slate-900 dark:text-white text-xs">{rider.vehicleNumber || '—'}</p>
                </div>
              </div>
              {rider.phone && (
                <a
                  href={`tel:${rider.phone}`}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 text-sm font-medium hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors"
                >
                  <Phone size={14} /> Call Rider
                </a>
              )}
            </div>
          ) : (
            <div className="text-center py-4">
              <Truck size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
              <p className="text-slate-400 text-sm">No rider assigned yet</p>
            </div>
          )}
        </div>

        {/* Order Info */}
        <div className="card p-5">
          <h3 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <MapPin size={16} className="text-orange-500" /> Delivery Info
          </h3>
          <div className="space-y-3">
            <div>
              <p className="text-xs text-slate-400 font-medium mb-0.5">Product</p>
              <p className="text-slate-900 dark:text-white font-medium text-sm">{order.productName}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 font-medium mb-0.5">Delivery Address</p>
              <p className="text-slate-700 dark:text-slate-300 text-sm">{order.address?.addressLine1}, {order.address?.city}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 font-medium mb-0.5">Order Date</p>
              <p className="text-slate-700 dark:text-slate-300 text-sm">
                {new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
            {order.estimatedArrival && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/20">
                <Clock size={14} className="text-blue-500" />
                <div>
                  <p className="text-xs text-slate-400">ETA</p>
                  <p className="text-sm font-medium text-blue-700 dark:text-blue-300">
                    {new Date(order.estimatedArrival).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
