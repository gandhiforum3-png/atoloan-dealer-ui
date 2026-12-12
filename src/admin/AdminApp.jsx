import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import AdminLayout from './AdminLayout'
import AdminApplications from './pages/AdminApplications'
import AdminCustomers from './pages/AdminCustomers'
import AdminLenders from './pages/AdminLenders'
import Dealers from './pages/Dealers'
import Staff from './pages/Staff'
import StaffLogin from './pages/StaffLogin'

// The staff site (VITE_SITE=admin, admin.<domain>). dealer-hub checks a staff token on every
// /admin call; signing in is a passkey at auth.<domain>, through the gateway on admin-api.<domain>.
function RequireStaff() {
  const { status } = useAuth()
  if (status === 'loading') return <div className="app-loading">Loading…</div>
  if (status === 'anonymous') return <Navigate to="/login" replace />
  return <Outlet />
}

function AdminApp() {
  return (
    <Routes>
      <Route path="/login" element={<StaffLogin />} />
      <Route element={<RequireStaff />}>
        <Route element={<AdminLayout />}>
          <Route path="/lenders" element={<AdminLenders />} />
          <Route path="/dealers" element={<Dealers />} />
          <Route path="/applications" element={<AdminApplications />} />
          <Route path="/customers" element={<AdminCustomers />} />
          <Route path="/staff" element={<Staff />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/lenders" replace />} />
    </Routes>
  )
}

export default AdminApp
