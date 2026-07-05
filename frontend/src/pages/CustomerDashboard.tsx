import { FormEvent, useEffect, useState } from "react";
import { PackagePlus } from "lucide-react";
import { customersApi, ordersApi } from "../api/requests";
import type { Order } from "../types/domain";

export function CustomerDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    customerName: "",
    productName: "",
    quantity: "1",
    weightKg: "1",
    address: "",
    deliveryDate: new Date().toISOString().slice(0, 10)
  });

  useEffect(() => {
    customersApi.myOrders().then(setOrders).catch(() => setOrders([]));
  }, []);

  async function createOrder(event: FormEvent) {
    event.preventDefault();
    const order = await ordersApi.create({
      customerName: form.customerName,
      productName: form.productName,
      quantity: Number(form.quantity),
      weightKg: Number(form.weightKg),
      address: form.address,
      deliveryDate: form.deliveryDate
    });
    setOrders((current) => [order, ...current]);
    setMessage("Order created. You will receive ETA updates after dispatch.");
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
      <form onSubmit={createOrder} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-ink">Create delivery order</h2>
        <div className="mt-5 space-y-4">
          {(["customerName", "productName", "address"] as const).map((key) => (
            <label className="block" key={key}>
              <span className="label">{key.replace(/([A-Z])/g, " $1")}</span>
              <input className="field mt-1" required value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} />
            </label>
          ))}
          <div className="grid grid-cols-2 gap-3">
            <input className="field" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} aria-label="Quantity" />
            <input className="field" value={form.weightKg} onChange={(event) => setForm({ ...form, weightKg: event.target.value })} aria-label="Weight in kilograms" />
          </div>
          <input className="field" type="date" value={form.deliveryDate} onChange={(event) => setForm({ ...form, deliveryDate: event.target.value })} />
          <button className="btn-primary w-full"><PackagePlus className="h-4 w-4" /> Place order</button>
          {message && <p className="rounded-md bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">{message}</p>}
        </div>
      </form>
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-ink">Order timeline</h2>
        <div className="mt-4 space-y-3">
          {orders.map((order) => (
            <article key={order.id} className="rounded-md border border-slate-200 p-4">
              <p className="font-semibold">{order.productName}</p>
              <p className="text-sm text-slate-500">{order.address}</p>
              <p className="mt-2 text-xs font-bold uppercase text-mint">{order.status.replace(/_/g, " ")}</p>
            </article>
          ))}
          {!orders.length && <p className="text-sm text-slate-500">No orders yet.</p>}
        </div>
      </section>
    </div>
  );
}
