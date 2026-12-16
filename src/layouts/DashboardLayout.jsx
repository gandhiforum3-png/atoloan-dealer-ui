import { Outlet } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Header from '../components/Header'
import { useAuth } from '../context/useAuth'
import './DashboardLayout.css'

function DashboardLayout() {
  const { user, logout } = useAuth()

  // The browser leaves for the gateway's sign-out (see AuthContext): no navigating here
  const handleLogout = () => logout()

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <div className="dashboard-layout-main">
        <Header user={user} onLogout={handleLogout} />
        <div className="dashboard-layout-content">
          <Outlet />
        </div>
      </div>
    </div>
  )
}

export default DashboardLayout
