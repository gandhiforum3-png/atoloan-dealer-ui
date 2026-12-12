import { Outlet, useNavigate } from 'react-router-dom'
import Header from '../components/Header'
import { useAuth } from '../context/useAuth'
import '../layouts/DashboardLayout.css'
import AdminSidebar from './AdminSidebar'

function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="dashboard-layout">
      <AdminSidebar />
      <div className="dashboard-layout-main">
        <Header user={user} subtitle="Atoloan staff" onLogout={handleLogout} />
        <div className="dashboard-layout-content">
          <Outlet />
        </div>
      </div>
    </div>
  )
}

export default AdminLayout
