import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Package, LogOut, Moon, Sun, Bell } from 'lucide-react';
import { useAuthStore, useThemeStore } from '../../store/auth.store';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import toast from 'react-hot-toast';

export default function CustomerLayout() {
  const navigate = useNavigate();
  const { user, clearAuth } = useAuthStore();
  const { isDark, toggleTheme } = useThemeStore();

  const { data: notifData } = useQuery({
    queryKey: ['customer-notifications'],
    queryFn: () => api.get('/notifications').then(r => r.data),
    refetchInterval: 30000,
  });

  const handleLogout = async () => {
    try { await api.post('/auth/logout'); } catch {}
    clearAuth();
    navigate('/customer/login');
    toast.success('Logged out');
  };

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 overflow-hidden">
      <aside className="w-60 flex-shrink-0 bg-white dark:bg-slate-900 border-r border-slate-100 dark:border-slate-800 flex flex-col">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-pink-600 flex items-center justify-center text-lg">📦</div>
            <div>
              <span className="font-bold text-slate-900 dark:text-white text-sm">RouteOptimizer</span>
              <span className="text-xs text-slate-400 block">Customer Portal</span>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {[
            { to: '/customer/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
            { to: '/customer/orders', icon: Package, label: 'My Orders' },
          ].map(item => (
            <NavLink key={item.to} to={item.to}
              className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
              <item.icon size={18} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-orange-500 to-pink-600 flex items-center justify-center text-white text-sm font-bold">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{user?.name}</p>
              <p className="text-xs text-slate-400 truncate">{user?.email}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={toggleTheme} className="flex-1 flex items-center justify-center py-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <div className="relative flex-1 flex items-center justify-center py-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors">
              <Bell size={16} />
              {notifData?.unreadCount > 0 && (
                <span className="absolute top-1 right-2 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                  {notifData.unreadCount > 9 ? '9+' : notifData.unreadCount}
                </span>
              )}
            </div>
            <button onClick={handleLogout} className="flex-1 flex items-center justify-center py-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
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
