import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { BarChart3, TrendingUp, Package, CheckCircle, XCircle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts';
import api from '../../services/api';

const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export default function AdminAnalytics() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: () => api.get('/admin/analytics').then(r => r.data.data),
  });

  if (isLoading) {
    return (
      <div className="grid md:grid-cols-2 gap-6">
        {[1,2,3,4].map(i => <div key={i} className="card p-6 h-64 shimmer" />)}
      </div>
    );
  }

  const ordersByDay = data?.ordersByDay || [];
  const revenueByDay = data?.revenueByDay || [];
  const statusBreakdown = data?.statusBreakdown || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Analytics</h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Last 30 days performance overview</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Orders Per Day */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card p-6">
          <h3 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Package size={18} className="text-blue-500" /> Orders Per Day
          </h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={ordersByDay.slice(-14)}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,116,139,0.1)" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={d => d.split('-').slice(1).join('/')} />
              <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} />
              <Tooltip
                contentStyle={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: '12px', fontSize: '12px' }}
              />
              <Bar dataKey="count" fill="#3b82f6" radius={[4,4,0,0]} name="Orders" />
            </BarChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Revenue Per Day */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card p-6">
          <h3 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <TrendingUp size={18} className="text-emerald-500" /> Revenue (₹)
          </h3>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={revenueByDay.slice(-14)}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,116,139,0.1)" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={d => d.split('-').slice(1).join('/')} />
              <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} />
              <Tooltip
                contentStyle={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: '12px', fontSize: '12px' }}
                formatter={(v: number) => [`₹${v.toLocaleString('en-IN')}`, 'Revenue']}
              />
              <Line type="monotone" dataKey="revenue" stroke="#22c55e" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Order Status Breakdown */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="card p-6">
          <h3 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <BarChart3 size={18} className="text-purple-500" /> Status Breakdown
          </h3>
          <div className="flex gap-4">
            <ResponsiveContainer width="50%" height={180}>
              <PieChart>
                <Pie data={statusBreakdown} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={70} innerRadius={40}>
                  {statusBreakdown.map((_: any, index: number) => (
                    <Cell key={index} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: '12px', fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex-1 space-y-2 overflow-y-auto max-h-48">
              {statusBreakdown.map((item: any, i: number) => (
                <div key={item.status} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="text-xs text-slate-600 dark:text-slate-400">{item.status.replace(/_/g, ' ')}</span>
                  </div>
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">{item.count}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Key Metrics */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="card p-6">
          <h3 className="font-semibold text-slate-900 dark:text-white mb-4">Quick Stats</h3>
          {[
            { label: 'Total Orders', value: statusBreakdown.reduce((s: number, i: any) => s + i.count, 0), icon: Package, color: 'text-blue-500' },
            { label: 'Delivered', value: statusBreakdown.find((s: any) => s.status === 'DELIVERED')?.count || 0, icon: CheckCircle, color: 'text-emerald-500' },
            { label: 'Cancelled', value: statusBreakdown.find((s: any) => s.status === 'CANCELLED')?.count || 0, icon: XCircle, color: 'text-red-500' },
            { label: 'Success Rate', value: `${Math.round((statusBreakdown.find((s: any) => s.status === 'DELIVERED')?.count || 0) / Math.max(statusBreakdown.reduce((s: number, i: any) => s + i.count, 0), 1) * 100)}%`, icon: TrendingUp, color: 'text-purple-500' },
          ].map(item => (
            <div key={item.label} className="flex items-center justify-between py-3 border-b border-slate-50 dark:border-slate-800 last:border-0">
              <div className="flex items-center gap-3">
                <item.icon size={18} className={item.color} />
                <span className="text-slate-600 dark:text-slate-400 text-sm">{item.label}</span>
              </div>
              <span className="font-bold text-slate-900 dark:text-white">{item.value}</span>
            </div>
          ))}
        </motion.div>
      </div>
    </div>
  );
}
