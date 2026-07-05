import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Package, Truck, MapPin, Zap, Shield, BarChart3, ArrowRight, Star } from 'lucide-react';

const features = [
  { icon: Zap, title: 'AI Route Optimization', desc: 'OR-Tools VRP algorithm finds the shortest path instantly', color: 'text-yellow-500', bg: 'bg-yellow-500/10' },
  { icon: MapPin, title: 'Live GPS Tracking', desc: 'Real-time rider location with 10-second updates', color: 'text-blue-500', bg: 'bg-blue-500/10' },
  { icon: Truck, title: 'Auto Rider Assignment', desc: 'Nearest available rider assigned automatically', color: 'text-green-500', bg: 'bg-green-500/10' },
  { icon: Package, title: 'Full Order Lifecycle', desc: '12 status stages from Pending to Delivered', color: 'text-purple-500', bg: 'bg-purple-500/10' },
  { icon: BarChart3, title: 'Analytics Dashboard', desc: 'Revenue, delivery stats, and performance metrics', color: 'text-orange-500', bg: 'bg-orange-500/10' },
  { icon: Shield, title: 'Delivery Verification', desc: 'OTP, photo, and signature proof of delivery', color: 'text-red-500', bg: 'bg-red-500/10' },
];

const portals = [
  {
    role: 'Admin',
    desc: 'Manage orders, riders, routes, and analytics',
    path: '/admin/login',
    gradient: 'from-blue-600 to-violet-600',
    demo: 'admin@routeoptimizer.com / Admin@123456',
    icon: '🏢',
  },
  {
    role: 'Rider',
    desc: 'View optimized routes and complete deliveries',
    path: '/rider/login',
    gradient: 'from-emerald-500 to-teal-600',
    demo: 'arjun@rider.com / Rider@12345',
    icon: '🛵',
  },
  {
    role: 'Customer',
    desc: 'Place orders and track your deliveries live',
    path: '/customer/login',
    gradient: 'from-orange-500 to-pink-600',
    demo: 'anjali@customer.com / Customer@12345',
    icon: '📦',
  },
];

export default function Landing() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-950 text-white overflow-hidden">
      {/* Animated background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-violet-500/10 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: '2s' }} />
      </div>

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-8 py-6 border-b border-white/5">
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl gradient-brand flex items-center justify-center">
            <Truck size={20} className="text-white" />
          </div>
          <div>
            <span className="text-xl font-bold text-white">RouteOptimizer</span>
            <span className="text-xs text-slate-400 block">AI-Powered Logistics</span>
          </div>
        </motion.div>
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="flex gap-3">
          <button onClick={() => navigate('/customer/register')} className="px-5 py-2 rounded-xl border border-white/20 text-white hover:bg-white/10 transition-all text-sm font-medium">
            Get Started
          </button>
        </motion.div>
      </header>

      {/* Hero */}
      <section className="relative z-10 text-center py-24 px-8">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-600/20 border border-blue-500/30 text-blue-300 text-sm font-medium mb-8">
            <Star size={14} className="fill-blue-400 text-blue-400" />
            Production-Ready SaaS Logistics Platform
          </div>
          <h1 className="text-5xl md:text-7xl font-black mb-6 leading-tight">
            Deliver Smarter,
            <br />
            <span className="text-gradient">Faster, Cheaper</span>
          </h1>
          <p className="text-xl text-slate-400 max-w-2xl mx-auto mb-12">
            AI-powered route optimization with real-time GPS tracking, automatic rider assignment, and beautiful dashboards for your entire delivery operation.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate('/admin/login')}
              className="btn-primary flex items-center gap-2 text-base"
            >
              Launch Admin Dashboard <ArrowRight size={18} />
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              onClick={() => navigate('/customer/register')}
              className="btn-secondary flex items-center gap-2 text-base bg-white/10 hover:bg-white/20 text-white border border-white/20"
            >
              Customer Portal <Package size={18} />
            </motion.button>
          </div>
        </motion.div>
      </section>

      {/* Features Grid */}
      <section className="relative z-10 py-16 px-8 max-w-6xl mx-auto">
        <motion.h2 initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} className="text-3xl font-bold text-center mb-12">
          Enterprise Features, Zero Compromise
        </motion.h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/8 hover:border-white/20 transition-all"
            >
              <div className={`w-12 h-12 rounded-xl ${f.bg} flex items-center justify-center mb-4`}>
                <f.icon size={24} className={f.color} />
              </div>
              <h3 className="font-semibold text-white mb-2">{f.title}</h3>
              <p className="text-slate-400 text-sm">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Portals */}
      <section className="relative z-10 py-16 px-8 max-w-5xl mx-auto">
        <motion.h2 initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} className="text-3xl font-bold text-center mb-4">
          Three Portals, One Platform
        </motion.h2>
        <p className="text-slate-400 text-center mb-12">Each portal has its own branding, permissions, and UX.</p>
        <div className="grid md:grid-cols-3 gap-6">
          {portals.map((p, i) => (
            <motion.div
              key={p.role}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              whileHover={{ scale: 1.02 }}
              onClick={() => navigate(p.path)}
              className="cursor-pointer p-6 rounded-2xl border border-white/10 hover:border-white/30 bg-white/5 transition-all group"
            >
              <div className={`text-4xl mb-4`}>{p.icon}</div>
              <div className={`text-2xl font-bold mb-2 bg-gradient-to-r ${p.gradient} bg-clip-text text-transparent`}>
                {p.role} Portal
              </div>
              <p className="text-slate-400 text-sm mb-4">{p.desc}</p>
              <div className="text-xs text-slate-500 font-mono bg-white/5 rounded-lg p-3 break-all">
                {p.demo}
              </div>
              <div className={`mt-4 flex items-center gap-2 text-sm font-medium bg-gradient-to-r ${p.gradient} bg-clip-text text-transparent group-hover:gap-3 transition-all`}>
                Open Portal <ArrowRight size={16} className="text-blue-400" />
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 text-center py-8 text-slate-500 text-sm border-t border-white/5">
        <p>RouteOptimizer — AI-Powered Smart Delivery Route Optimization System</p>
        <p className="mt-1">Built with React 18 · Node.js · Prisma · Socket.io · React Leaflet · OR-Tools</p>
      </footer>
    </div>
  );
}
