import { Routes, Route, Navigate, Outlet } from 'react-router-dom'
import DashboardLayout from './layouts/DashboardLayout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import SoftPull from './pages/SoftPull'
import BankNetwork from './pages/BankNetwork'
import Applications from './pages/Applications'
import Billing from './pages/Billing'
import BillingCheckout from './pages/BillingCheckout'
import QRCode from './pages/QRCode'
import ChangePassword from './pages/ChangePassword'
import Users from './pages/Users'
import { useAuth } from './context/useAuth'
import { hasRole } from './utils/roles'

function RequireAuth() {
  const { status, user } = useAuth()

  if (status === 'loading') {
    return <div className="app-loading">Loading…</div>
  }

  if (status === 'anonymous') {
    return <Navigate to="/login" replace />
  }

  if (user?.must_change_password) {
    return <ChangePassword />
  }

  return <Outlet />
}

// Same idea for the dealership roles (owner > manager > staff): dealer-hub answers 403
// to anyone below the route's role.
function RequireRole({ role }) {
  const { user } = useAuth()
  return hasRole(user, role) ? <Outlet /> : <Navigate to="/dashboard" replace />
}

// Dealer Hub (VITE_SITE=dealer). Atoloan staff have their own site: src/admin/AdminApp.jsx
function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />

      <Route element={<RequireAuth />}>
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/soft-pull" element={<SoftPull />} />
          <Route path="/applications" element={<Applications />} />
          <Route element={<RequireRole role="manager" />}>
            <Route path="/bank-network" element={<BankNetwork />} />
            <Route path="/qr-code" element={<QRCode />} />
          </Route>
          <Route element={<RequireRole role="owner" />}>
            <Route path="/billing" element={<Billing />} />
            <Route path="/billing/checkout" element={<BillingCheckout />} />
            <Route path="/users" element={<Users />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

export default App
