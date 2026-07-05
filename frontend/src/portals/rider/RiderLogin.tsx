import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Truck, Lock, Mail, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useAuthStore } from '../../store/auth.store';

const schema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(6, 'Password too short'),
});
type FormData = z.infer<typeof schema>;

export default function RiderLogin() {
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { ...data, portal: 'rider' });
      const { accessToken, user } = res.data.data;
      setAuth(user, accessToken);
      toast.success(`Welcome, ${user.name}!`);
      navigate('/rider/dashboard');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden" style={{ background: 'linear-gradient(135deg, #064e3b 0%, #065f46 50%, #047857 100%)' }}>
      <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-400/10 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-48 h-48 bg-teal-400/10 rounded-full blur-3xl" />

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 200 }}
            className="w-16 h-16 mx-auto rounded-2xl bg-white/20 backdrop-blur border border-white/30 flex items-center justify-center mb-4 text-3xl"
          >
            🛵
          </motion.div>
          <h1 className="text-2xl font-bold text-white">Rider Portal</h1>
          <p className="text-emerald-200 mt-1">Delivery Partner Dashboard</p>
        </div>

        <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-8">
          <div className="flex items-start gap-3 p-3 rounded-xl bg-emerald-500/20 border border-emerald-400/30 mb-6">
            <AlertCircle size={16} className="text-emerald-300 mt-0.5 shrink-0" />
            <div>
              <p className="text-emerald-200 text-xs font-medium">Demo Login</p>
              <p className="text-emerald-300 text-xs font-mono mt-1">arjun@rider.com</p>
              <p className="text-emerald-300 text-xs font-mono">Rider@12345</p>
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="text-emerald-200 text-sm font-medium mb-1.5 block">Email</label>
              <div className="relative">
                <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-400" />
                <input {...register('email')} type="email" placeholder="rider@company.com"
                  className="w-full pl-11 pr-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-emerald-400/60 focus:outline-none focus:ring-2 focus:ring-emerald-400 transition-all" />
              </div>
              {errors.email && <p className="text-red-400 text-xs mt-1">{errors.email.message}</p>}
            </div>
            <div>
              <label className="text-emerald-200 text-sm font-medium mb-1.5 block">Password</label>
              <div className="relative">
                <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-400" />
                <input {...register('password')} type={showPassword ? 'text' : 'password'} placeholder="••••••••"
                  className="w-full pl-11 pr-12 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-emerald-400/60 focus:outline-none focus:ring-2 focus:ring-emerald-400 transition-all" />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-emerald-400">
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password && <p className="text-red-400 text-xs mt-1">{errors.password.message}</p>}
            </div>
            <motion.button whileTap={{ scale: 0.98 }} type="submit" disabled={loading}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-semibold transition-all disabled:opacity-50 flex items-center justify-center gap-2">
              {loading ? <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Signing in...</> : 'Sign in to Rider Portal'}
            </motion.button>
          </form>
        </div>
        <p className="text-center mt-6">
          <button onClick={() => navigate('/')} className="text-emerald-300 hover:text-white text-sm transition-colors">← Back to Home</button>
        </p>
      </motion.div>
    </div>
  );
}
