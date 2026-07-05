import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

// Admin Portal
import AdminLogin from './portals/admin/AdminLogin';
import AdminDashboard from './portals/admin/AdminDashboard';
import AdminOrders from './portals/admin/AdminOrders';
import AdminRiders from './portals/admin/AdminRiders';
import AdminAnalytics from './portals/admin/AdminAnalytics';
import AdminLayout from './portals/admin/AdminLayout';

// Rider Portal
import RiderLogin from './portals/rider/RiderLogin';
import RiderDashboard from './portals/rider/RiderDashboard';
import RiderLayout from './portals/rider/RiderLayout';

// Customer Portal
import CustomerLogin from './portals/customer/CustomerLogin';
import CustomerRegister from './portals/customer/CustomerRegister';
import CustomerDashboard from './portals/customer/CustomerDashboard';
import CustomerOrders from './portals/customer/CustomerOrders';
import CustomerTrack from './portals/customer/CustomerTrack';
import CustomerLayout from './portals/customer/CustomerLayout';

// Guards
import { AdminGuard, RiderGuard, CustomerGuard } from './components/Guards';

// Landing
import Landing from './pages/Landing';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Landing */}
        <Route path="/" element={<Landing />} />

        {/* Admin Portal */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminGuard><AdminLayout /></AdminGuard>}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="riders" element={<AdminRiders />} />
          <Route path="analytics" element={<AdminAnalytics />} />
        </Route>

        {/* Rider Portal */}
        <Route path="/rider/login" element={<RiderLogin />} />
        <Route path="/rider" element={<RiderGuard><RiderLayout /></RiderGuard>}>
          <Route index element={<Navigate to="/rider/dashboard" replace />} />
          <Route path="dashboard" element={<RiderDashboard />} />
        </Route>

        {/* Customer Portal */}
        <Route path="/customer/login" element={<CustomerLogin />} />
        <Route path="/customer/register" element={<CustomerRegister />} />
        <Route path="/customer" element={<CustomerGuard><CustomerLayout /></CustomerGuard>}>
          <Route index element={<Navigate to="/customer/dashboard" replace />} />
          <Route path="dashboard" element={<CustomerDashboard />} />
          <Route path="orders" element={<CustomerOrders />} />
          <Route path="track/:orderId" element={<CustomerTrack />} />
        </Route>

        {/* 404 */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
