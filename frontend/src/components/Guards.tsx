import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../store/auth.store';
import { motion } from 'framer-motion';

interface GuardProps {
  children: React.ReactNode;
}

// Full-screen spinner shown while session is being initialized
function AuthLoader() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
        className="w-10 h-10 border-3 border-blue-500/30 border-t-blue-500 rounded-full mb-4"
        style={{ borderWidth: '3px' }}
      />
      <p className="text-slate-400 text-sm font-medium">Restoring session...</p>
    </div>
  );
}

export const AdminGuard = ({ children }: GuardProps) => {
  const { isAuthenticated, isInitialized, user } = useAuthStore();
  if (!isInitialized) return <AuthLoader />;
  if (!isAuthenticated || user?.role !== 'ADMIN') {
    return <Navigate to="/admin/login" replace />;
  }
  return <>{children}</>;
};

export const RiderGuard = ({ children }: GuardProps) => {
  const { isAuthenticated, isInitialized, user } = useAuthStore();
  if (!isInitialized) return <AuthLoader />;
  if (!isAuthenticated || user?.role !== 'RIDER') {
    return <Navigate to="/rider/login" replace />;
  }
  return <>{children}</>;
};

export const CustomerGuard = ({ children }: GuardProps) => {
  const { isAuthenticated, isInitialized, user } = useAuthStore();
  if (!isInitialized) return <AuthLoader />;
  if (!isAuthenticated || user?.role !== 'CUSTOMER') {
    return <Navigate to="/customer/login" replace />;
  }
  return <>{children}</>;
};
