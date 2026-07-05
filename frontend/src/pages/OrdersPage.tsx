import { FormEvent, useEffect, useState } from "react";
import { Loader2, Plus, Search } from "lucide-react";
import { ordersApi, ridersApi } from "../api/requests";
import type { Order, OrderStatus, Rider } from "../types/domain";

const statuses: OrderStatus[] = ["pending", "confirmed", "packed", "ready_for_pickup", "rider_assigned", "picked_up", "out_for_delivery", "nearby", "delivered", "cancelled", "failed_delivery", "returned"];

export function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [search, setSearch] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    customerName: "",
    productName: "",
    address: "",
    quantity: "1",
    weightKg: "1",
    latitude: "",
    longitude: "",
    deliveryDate: new Date().toISOString().slice(0, 10)
  });

  async function load() {
    setLoading(true);
    const [orderData, riderData] = await Promise.all([
      ordersApi.list({ search, deliveryDate: deliveryDate || undefined, status: status || undefined }),
      ridersApi.list()
    ]);
    setOrders(orderData);
    setRiders(riderData);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function createOrder(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    await ordersApi.create({
      customerName: form.customerName,
      productName: form.productName,
      address: form.address,
      quantity: Number(form.quantity),
      weightKg: Number(form.weightKg),
      deliveryDate: form.deliveryDate,
      latitude: form.latitude ? Number(form.latitude) : undefined,
      longitude: form.longitude ? Number(form.longitude) : undefined
    });
    setForm({ ...form, customerName: "", productName: "", address: "", latitude: "", longitude: "" });
    setMessage("Order created and added to dispatch queue.");
    await load();
  }

  async function assign(orderId: string, riderId: string) {
    await ordersApi.assign(orderId, riderId);
    setMessage("Delivery assigned to rider.");
    await load();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
      <form onSubmit={createOrder} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-ink">Create order</h2>
        <div className="mt-5 space-y-4">
          {["customerName", "productName", "address"].map((key) => (
            <label className="block" key={key}>
              <span className="label">{key.replace(/([A-Z])/g, " $1")}</span>
              <input
                className="field mt-1"
                required
                value={form[key as keyof typeof form]}
                onChange={(event) => setForm({ ...form, [key]: event.target.value })}
              />
            </label>
          ))}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="label">Quantity</span>
              <input className="field mt-1" required value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} />
            </label>
            <label className="block">
              <span className="label">Weight kg</span>
              <input className="field mt-1" required value={form.weightKg} onChange={(event) => setForm({ ...form, weightKg: event.target.value })} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="label">Latitude</span>
              <input className="field mt-1" value={form.latitude} onChange={(event) => setForm({ ...form, latitude: event.target.value })} />
            </label>
            <label className="block">
              <span className="label">Longitude</span>
              <input className="field mt-1" value={form.longitude} onChange={(event) => setForm({ ...form, longitude: event.target.value })} />
            </label>
          </div>
          <label className="block">
            <span className="label">Delivery date</span>
            <input className="field mt-1" type="date" required value={form.deliveryDate} onChange={(event) => setForm({ ...form, deliveryDate: event.target.value })} />
          </label>
          <button className="btn-primary w-full">
            <Plus className="h-4 w-4" />
            Add order
          </button>
          {message && <p className="rounded-md bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">{message}</p>}
        </div>
      </form>

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-xl font-bold text-ink">Orders</h2>
            <p className="text-sm text-slate-500">Search, filter, and assign deliveries.</p>
          </div>
          <div className="grid gap-2 md:grid-cols-[180px_150px_150px_auto]">
            <input className="field" placeholder="Search" value={search} onChange={(event) => setSearch(event.target.value)} />
            <input className="field" type="date" value={deliveryDate} onChange={(event) => setDeliveryDate(event.target.value)} />
            <select className="field" value={status} onChange={(event) => setStatus(event.target.value as OrderStatus | "")}>
              <option value="">All statuses</option>
              {statuses.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <button className="btn-secondary" onClick={load}>
              <Search className="h-4 w-4" />
              Filter
            </button>
          </div>
        </div>
        <div className="mt-5 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2">Customer</th>
                <th>Product</th>
                <th>Date</th>
                <th>Status</th>
                <th>Rider</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr><td className="py-5" colSpan={5}><Loader2 className="h-5 w-5 animate-spin text-mint" /></td></tr>
              )}
              {!loading && orders.map((order) => (
                <tr key={order.id}>
                  <td className="py-3">
                    <p className="font-semibold">{order.customerName}</p>
                    <p className="text-xs text-slate-500">{order.address}</p>
                  </td>
                  <td>{order.productName}</td>
                  <td>{order.deliveryDate.slice(0, 10)}</td>
                  <td><span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold">{order.status}</span></td>
                  <td>
                    <select className="field max-w-44" value={order.riderId ?? ""} onChange={(event) => assign(order.id, event.target.value)}>
                      <option value="">Unassigned</option>
                      {riders.map((rider) => <option key={rider.id} value={rider.id}>{rider.user.name}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
