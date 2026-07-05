import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut, Moon, Sun } from 'lucide-react';
import { useAuthStore, useThemeStore } from '../../store/auth.store';
import api from '../../services/api';
import toast from 'react-hot-toast';

export default function RiderLayout() {
  const navigate = useNavigate();
  const { user, clearAuth } = useAuthStore();
  const { isDark, toggleTheme } = useThemeStore();

  const handleLogout = async () => {
    try { await api.post('/auth/logout'); } catch {}
    clearAuth();
    navigate('/rider/login');
    toast.success('Logged out');
  };

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 overflow-hidden">
      <aside className="w-60 flex-shrink-0 bg-emerald-900 dark:bg-slate-900 flex flex-col">
        <div className="p-6 border-b border-emerald-800 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-xl">🛵</div>
            <div>
              <span className="font-bold text-white text-sm">Rider Portal</span>
              <span className="text-xs text-emerald-400 block">Delivery Partner</span>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4">
          <NavLink to="/rider/dashboard"
            className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${isActive ? 'bg-emerald-500/20 text-emerald-300' : 'text-emerald-400 hover:bg-emerald-800 hover:text-white'}`}>
            <LayoutDashboard size={18} /> Dashboard
          </NavLink>
        </nav>

        <div className="p-4 border-t border-emerald-800 dark:border-slate-800">
          <div className="flex items-center gap-3 mb-3 px-2">
            <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center text-white text-xs font-bold">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.name}</p>
              <p className="text-xs text-emerald-400 truncate">{user?.email}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={toggleTheme} className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-emerald-400 hover:bg-emerald-800 transition-colors text-sm">
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button onClick={handleLogout} className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-red-400 hover:bg-red-500/10 transition-colors text-sm">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-6">
        <Outlet />
      </main>
    </div>
  );
}
