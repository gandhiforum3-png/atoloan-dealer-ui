import { useEffect, useState } from 'react'
import { listLenders } from '../api/admin'
import BrandMark from '../components/BrandMark'
import { SidebarLink } from '../components/Sidebar'
import '../components/Sidebar.css'
import { LENDERS_CHANGED_EVENT } from './pages/AdminLenders'

const ITEMS = [
  { to: '/lenders', label: 'Lender Approvals', icon: 'bank', badge: 'pendingLenders' },
  { to: '/dealers', label: 'Dealers', icon: 'user-cog' },
  { to: '/applications', label: 'All Applications', icon: 'folder-open' },
  { to: '/customers', label: 'Customers', icon: 'users' },
  { to: '/staff', label: 'Staff', icon: 'shield-check' },
]

// Pending-lender count for the badge; refreshed when the lender queue changes.
function usePendingLenderCount() {
  const [count, setCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    const refresh = () =>
      listLenders()
        .then((lenders) => !cancelled && setCount(lenders.filter((l) => l.approval_status === 'pending').length))
        .catch(() => {}) // a missing badge must never break navigation
    refresh()
    window.addEventListener(LENDERS_CHANGED_EVENT, refresh)
    return () => {
      cancelled = true
      window.removeEventListener(LENDERS_CHANGED_EVENT, refresh)
    }
  }, [])

  return count
}

function AdminSidebar() {
  const pendingLenders = usePendingLenderCount()
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <BrandMark variant="sidebar" />
      </div>
      <nav className="sidebar-nav" aria-label="Atoloan staff">
        <p className="sidebar-section-label">Atoloan Staff</p>
        {ITEMS.map((item) => (
          <SidebarLink key={item.to} item={item} badge={item.badge === 'pendingLenders' ? pendingLenders : 0} />
        ))}
      </nav>
    </aside>
  )
}

export default AdminSidebar
