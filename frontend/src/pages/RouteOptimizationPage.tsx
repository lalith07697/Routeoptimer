import { useEffect, useMemo, useState } from "react";
import { Loader2, Route as RouteIcon, Wand2 } from "lucide-react";
import { ordersApi, ridersApi, routesApi } from "../api/requests";
import { RouteMap } from "../components/map/RouteMap";
import type { OptimizedRoute, Order, Rider } from "../types/domain";

export function RouteOptimizationPage() {
  const today = new Date().toISOString().slice(0, 10);
  const [deliveryDate, setDeliveryDate] = useState(today);
  const [orders, setOrders] = useState<Order[]>([]);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [routes, setRoutes] = useState<OptimizedRoute[]>([]);
  const [selectedRider, setSelectedRider] = useState("");
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [activeRoute, setActiveRoute] = useState<OptimizedRoute | null>(null);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    const [orderData, riderData, routeData] = await Promise.all([
      ordersApi.list({ deliveryDate, status: "pending" }),
      ridersApi.list(),
      routesApi.history()
    ]);
    setOrders(orderData);
    setRiders(riderData);
    setRoutes(routeData);
    setSelectedOrderIds(orderData.map((order) => order.id));
    setSelectedRider((current) => current || riderData[0]?.id || "");
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [deliveryDate]);

  const selectedOrders = useMemo(() => orders.filter((order) => selectedOrderIds.includes(order.id)), [orders, selectedOrderIds]);

  async function optimize() {
    if (!selectedRider) return;
    setLoading(true);
    const route = await routesApi.optimize({ riderId: selectedRider, deliveryDate, orderIds: selectedOrderIds });
    setActiveRoute(route);
    const history = await routesApi.history();
    setRoutes(history);
    setLoading(false);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-ink">Route optimization</h2>
            <p className="mt-1 text-sm text-slate-500">Select pending stops and generate a rider route.</p>
          </div>
          <div className="grid gap-3 md:grid-cols-[180px_220px_auto]">
            <input className="field" type="date" value={deliveryDate} onChange={(event) => setDeliveryDate(event.target.value)} />
            <select className="field" value={selectedRider} onChange={(event) => setSelectedRider(event.target.value)}>
              {riders.map((rider) => <option key={rider.id} value={rider.id}>{rider.user.name}</option>)}
            </select>
            <button className="btn-primary" disabled={loading || !selectedOrderIds.length || !selectedRider} onClick={optimize}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              Optimize
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="font-bold text-ink">Pending deliveries</h3>
          <div className="mt-4 space-y-3">
            {orders.map((order) => (
              <label key={order.id} className="flex gap-3 rounded-md border border-slate-200 p-3">
                <input
                  type="checkbox"
                  checked={selectedOrderIds.includes(order.id)}
                  onChange={(event) =>
                    setSelectedOrderIds((current) =>
                      event.target.checked ? [...current, order.id] : current.filter((id) => id !== order.id)
                    )
                  }
                />
                <span>
                  <span className="block font-semibold">{order.customerName}</span>
                  <span className="text-sm text-slate-500">{order.address}</span>
                </span>
              </label>
            ))}
            {!orders.length && <p className="text-sm text-slate-500">No pending deliveries for this date.</p>}
          </div>
        </section>

        <section className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-ink">Optimized route</h3>
              {activeRoute && (
                <div className="text-right text-sm">
                  <p className="font-bold">{activeRoute.totalDistance.toFixed(1)} km</p>
                  <p className="text-slate-500">{activeRoute.estimatedTime} min ETA</p>
                </div>
              )}
            </div>
            <div className="mt-4">
              <RouteMap route={activeRoute} orders={selectedOrders} />
            </div>
          </div>
          {activeRoute && (
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-bold text-ink">Delivery sequence</h3>
              <ol className="mt-3 space-y-2">
                {activeRoute.stops.map((stop) => (
                  <li key={stop.id} className="rounded-md bg-slate-50 p-3 text-sm">
                    <span className="font-bold">Stop {stop.stopNumber}: </span>
                    {stop.order.customerName} · {stop.distanceFromPrevious.toFixed(1)} km from previous
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="flex items-center gap-2 font-bold text-ink"><RouteIcon className="h-4 w-4 text-mint" /> Route history</h3>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {routes.map((route) => (
            <button key={route.id} className="rounded-lg border border-slate-200 p-4 text-left hover:border-mint" onClick={() => setActiveRoute(route)}>
              <p className="font-semibold">{route.rider.user.name}</p>
              <p className="text-sm text-slate-500">{route.deliveryDate.slice(0, 10)} · {route.stops.length} stops</p>
              <p className="mt-2 text-sm font-bold">{route.totalDistance.toFixed(1)} km · {route.estimatedTime} min</p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
