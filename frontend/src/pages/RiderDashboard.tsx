import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Navigation } from "lucide-react";
import { ordersApi, ridersApi, routesApi } from "../api/requests";
import { RouteMap } from "../components/map/RouteMap";
import type { OptimizedRoute, Order, OrderStatus } from "../types/domain";

export function RiderDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [routes, setRoutes] = useState<OptimizedRoute[]>([]);
  const [activeRoute, setActiveRoute] = useState<OptimizedRoute | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const [orderData, routeData] = await Promise.all([ridersApi.myOrders(), routesApi.myRoutes()]);
    setOrders(orderData);
    setRoutes(routeData);
    setActiveRoute(routeData[0] ?? null);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function updateStatus(orderId: string, status: OrderStatus) {
    await ordersApi.updateStatus(orderId, status);
    await load();
  }

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading rider board...</p>;

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-ink">Assigned route</h2>
            <p className="text-sm text-slate-500">Follow the optimized sequence and update delivery status.</p>
          </div>
          {activeRoute && (
            <div className="text-sm">
              <span className="font-bold">{activeRoute.totalDistance.toFixed(1)} km</span>
              <span className="mx-2 text-slate-300">|</span>
              <span>{activeRoute.estimatedTime} min ETA</span>
            </div>
          )}
        </div>
        <div className="mt-5">
          <RouteMap route={activeRoute} orders={orders} />
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="font-bold text-ink">Delivery sequence</h3>
          <div className="mt-4 space-y-3">
            {(activeRoute?.stops ?? []).map((stop) => (
              <article key={stop.id} className="rounded-lg border border-slate-200 p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <p className="text-sm font-bold text-mint">Stop {stop.stopNumber}</p>
                    <h4 className="text-lg font-bold text-ink">{stop.order.customerName}</h4>
                    <p className="text-sm text-slate-500">{stop.order.productName}</p>
                    <p className="mt-2 text-sm">{stop.order.address}</p>
                  </div>
                  <select className="field max-w-44" value={stop.order.status} onChange={(event) => updateStatus(stop.order.id, event.target.value as OrderStatus)}>
                    <option value="rider_assigned">Rider assigned</option>
                    <option value="picked_up">Picked up</option>
                    <option value="out_for_delivery">Out for delivery</option>
                    <option value="nearby">Nearby</option>
                    <option value="delivered">Delivered</option>
                    <option value="failed_delivery">Failed delivery</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </article>
            ))}
            {!activeRoute && <p className="text-sm text-slate-500">No optimized route assigned yet.</p>}
          </div>
        </section>

        <aside className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="flex items-center gap-2 font-bold text-ink"><Navigation className="h-4 w-4 text-mint" /> My routes</h3>
          <div className="mt-4 space-y-3">
            {routes.map((route) => (
              <button key={route.id} onClick={() => setActiveRoute(route)} className="w-full rounded-md border border-slate-200 p-3 text-left hover:border-mint">
                <p className="font-semibold">{route.deliveryDate.slice(0, 10)}</p>
                <p className="text-sm text-slate-500">{route.stops.length} stops · {route.totalDistance.toFixed(1)} km</p>
              </button>
            ))}
          </div>
          <div className="mt-6 rounded-md bg-emerald-50 p-4 text-sm text-emerald-800">
            <CheckCircle2 className="mb-2 h-5 w-5" />
            {orders.filter((order) => order.status === "delivered").length} deliveries completed.
          </div>
        </aside>
      </div>
    </div>
  );
}
