import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Boxes, ClipboardList, LogOut, MapPinned, Route, Truck } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const adminLinks = [
    { to: "/admin/dashboard", label: "Dashboard", icon: Boxes },
    { to: "/orders", label: "Orders", icon: ClipboardList },
    { to: "/routes", label: "Routes", icon: Route }
  ];
  const riderLinks = [{ to: "/rider/dashboard", label: "Rider Board", icon: Truck }];
  const customerLinks = [{ to: "/customer/dashboard", label: "My Orders", icon: ClipboardList }];
  const links = user?.role === "admin" ? adminLinks : user?.role === "rider" ? riderLinks : customerLinks;

  return (
    <div className="min-h-screen bg-slate-100">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-slate-200 bg-white p-5 md:block">
        <div className="flex items-center gap-3 text-xl font-bold text-ink">
          <MapPinned className="h-7 w-7 text-mint" />
          RouteOptimer
        </div>
        <nav className="mt-8 space-y-2">
          {links.map((link) => {
            const Icon = link.icon;
            return (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-semibold ${
                    isActive ? "bg-mint text-white" : "text-slate-600 hover:bg-slate-100"
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {link.label}
              </NavLink>
            );
          })}
        </nav>
      </aside>
      <div className="md:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:px-8">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">{user?.role}</p>
              <h1 className="text-lg font-bold text-ink">{user?.name}</h1>
            </div>
            <button
              className="btn-secondary"
              onClick={() => {
                logout();
                navigate(user?.role === "rider" ? "/rider/login" : user?.role === "customer" ? "/customer/login" : "/admin/login");
              }}
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </header>
        <main className="p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
