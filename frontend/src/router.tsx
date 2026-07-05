import { createBrowserRouter, Navigate } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import { ProtectedRoute } from "./components/layout/ProtectedRoute";
import { AdminDashboard } from "./pages/AdminDashboard";
import { LoginPage } from "./pages/LoginPage";
import { OrdersPage } from "./pages/OrdersPage";
import { RiderDashboard } from "./pages/RiderDashboard";
import { RouteOptimizationPage } from "./pages/RouteOptimizationPage";
import { CustomerDashboard } from "./pages/CustomerDashboard";
import { CustomerRegisterPage } from "./pages/CustomerRegisterPage";

export const router = createBrowserRouter([
  { path: "/login", element: <Navigate to="/admin/login" replace /> },
  { path: "/admin/login", element: <LoginPage portal="admin" /> },
  { path: "/rider/login", element: <LoginPage portal="rider" /> },
  { path: "/customer/login", element: <LoginPage portal="customer" /> },
  { path: "/customer/register", element: <CustomerRegisterPage /> },
  {
    element: <ProtectedRoute roles={["admin"]} />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: "/admin", element: <Navigate to="/admin/dashboard" replace /> },
          { path: "/admin/dashboard", element: <AdminDashboard /> },
          { path: "/orders", element: <OrdersPage /> },
          { path: "/routes", element: <RouteOptimizationPage /> }
        ]
      }
    ]
  },
  {
    element: <ProtectedRoute roles={["rider"]} />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: "/rider", element: <Navigate to="/rider/dashboard" replace /> },
          { path: "/rider/dashboard", element: <RiderDashboard /> }
        ]
      }
    ]
  },
  {
    element: <ProtectedRoute roles={["customer"]} />,
    children: [
      {
        element: <AppLayout />,
        children: [{ path: "/customer/dashboard", element: <CustomerDashboard /> }]
      }
    ]
  },
  { path: "*", element: <Navigate to="/admin/login" replace /> }
]);
