import { useEffect, useMemo, useState } from "react";
import { CalendarDays, PackageCheck, Route, Truck } from "lucide-react";
import { ordersApi, ridersApi, routesApi } from "../api/requests";
import type { OptimizedRoute, Order, Rider } from "../types/domain";

export function AdminDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [routes, setRoutes] = useState<OptimizedRoute[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([ordersApi.list(), ridersApi.list(), routesApi.history()])
      .then(([orderData, riderData, routeData]) => {
        setOrders(orderData);
        setRiders(riderData);
        setRoutes(routeData);
      })
      .finally(() => setLoading(false));
  }, []);

  const stats = useMemo(
    () => [
      { label: "Pending deliveries", value: orders.filter((order) => order.status === "pending").length, icon: PackageCheck },
      { label: "Active riders", value: riders.length, icon: Truck },
      { label: "Routes generated", value: routes.length, icon: Route },
      { label: "Due today", value: orders.filter((order) => order.deliveryDate.slice(0, 10) === new Date().toISOString().slice(0, 10)).length, icon: CalendarDays }
    ],
    [orders, riders, routes]
  );

  if (loading) return <p className="text-sm text-slate-500">Loading operations summary...</p>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-ink">Operations dashboard</h2>
        <p className="mt-1 text-sm text-slate-500">Dispatch overview across orders, riders, and optimized routes.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <article key={stat.label} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-500">{stat.label}</p>
                <Icon className="h-5 w-5 text-mint" />
              </div>
              <p className="mt-3 text-3xl font-bold text-ink">{stat.value}</p>
            </article>
          );
        })}
      </div>
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-lg font-bold text-ink">Recent route history</h3>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2">Rider</th>
                <th>Date</th>
                <th>Stops</th>
                <th>Distance</th>
                <th>ETA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {routes.slice(0, 8).map((route) => (
                <tr key={route.id}>
                  <td className="py-3 font-semibold">{route.rider.user.name}</td>
                  <td>{route.deliveryDate.slice(0, 10)}</td>
                  <td>{route.stops.length}</td>
                  <td>{route.totalDistance.toFixed(1)} km</td>
                  <td>{route.estimatedTime} min</td>
                </tr>
              ))}
              {!routes.length && (
                <tr>
                  <td className="py-4 text-slate-500" colSpan={5}>No routes generated yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
