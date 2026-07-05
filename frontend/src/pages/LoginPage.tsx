import { FormEvent, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Loader2, MapPinned } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import type { Role } from "../types/domain";

type LoginPageProps = {
  portal: Extract<Role, "admin" | "rider" | "customer">;
};

const portalCopy = {
  admin: {
    eyebrow: "Admin operations portal",
    title: "Control tower for every delivery promise.",
    subtitle: "Monitor orders, riders, route generation, and live delivery progress.",
    email: "admin@routeoptimer.local"
  },
  rider: {
    eyebrow: "Rider delivery portal",
    title: "Your route, stops, and delivery actions in one place.",
    subtitle: "Follow optimized stops, update status, and share live location.",
    email: "rider@routeoptimer.local"
  },
  customer: {
    eyebrow: "Customer tracking portal",
    title: "Track orders from checkout to doorstep.",
    subtitle: "Create orders, view delivery progress, and receive ETA updates.",
    email: "customer@example.com"
  }
} as const;

export function LoginPage({ portal }: LoginPageProps) {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState<string>(portalCopy[portal].email);
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to={user.role === "admin" ? "/admin/dashboard" : user.role === "rider" ? "/rider/dashboard" : "/customer/dashboard"} replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const loggedIn = await login(email, password);
      navigate(loggedIn.role === "admin" ? "/admin/dashboard" : loggedIn.role === "rider" ? "/rider/dashboard" : "/customer/dashboard");
    } catch {
      setError("Could not sign in. Check the credentials and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-slate-100 lg:grid-cols-[1.1fr_0.9fr]">
      <section className="flex flex-col justify-between bg-ink p-8 text-white">
        <div className="flex items-center gap-3 text-xl font-bold">
          <MapPinned className="h-8 w-8 text-amber" />
          RouteOptimer
        </div>
        <div className="max-w-2xl py-20">
          <p className="mb-4 text-sm font-bold uppercase text-amber">{portalCopy[portal].eyebrow}</p>
          <h1 className="text-4xl font-bold leading-tight md:text-6xl">{portalCopy[portal].title}</h1>
          <p className="mt-5 max-w-xl text-lg text-slate-200">
            {portalCopy[portal].subtitle}
          </p>
        </div>
        <p className="text-sm text-slate-300">OpenStreetMap routing interface for dispatch and riders.</p>
      </section>
      <section className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-md rounded-lg bg-white p-8 shadow-sm">
          <h2 className="text-2xl font-bold text-ink">Sign in</h2>
          <p className="mt-2 text-sm text-slate-500">Use the seeded admin or rider account to start.</p>
          <div className="mt-6 space-y-4">
            <label className="block">
              <span className="label">Email</span>
              <input className="field mt-1" value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            <label className="block">
              <span className="label">Password</span>
              <input className="field mt-1" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
            {error && <p className="rounded-md bg-red-50 p-3 text-sm font-medium text-red-700">{error}</p>}
            <button className="btn-primary w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign in
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
