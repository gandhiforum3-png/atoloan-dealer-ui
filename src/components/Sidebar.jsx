import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { hasRole } from '../utils/roles'
import BrandMark from './BrandMark'
import './Sidebar.css'
import Icon from './Icon'

// Unset in an environment → the link hides itself.
const CUSTOMER_SITE_URL = import.meta.env.VITE_CUSTOMER_SITE_URL

// `role`: the least a user needs to see the item (owner > manager > staff)
const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: 'home', role: 'staff' },
  { to: '/soft-pull', label: 'Soft Pull', icon: 'user-check', role: 'staff' },
  { to: '/bank-network', label: 'Bank Network', icon: 'shield-check', role: 'manager' },
  { to: '/applications', label: 'Applications', icon: 'file', role: 'staff' },
  { to: '/billing', label: 'Billing', icon: 'credit-card', role: 'owner' },
  { to: '/qr-code', label: 'QR Code', icon: 'qr-code', role: 'manager' },
  { to: '/users', label: 'Users', icon: 'users', role: 'owner' },
]

export function SidebarLink({ item, badge = 0 }) {
  return (
    <NavLink to={item.to} className={({ isActive }) => `sidebar-link${isActive ? ' sidebar-link--active' : ''}`}>
      <Icon name={item.icon} />
      <span>{item.label}</span>
      {badge > 0 && (
        <span className="sidebar-badge" aria-label={`${badge} pending`}>
          {badge}
        </span>
      )}
    </NavLink>
  )
}

function Sidebar() {
  const { user } = useAuth()

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <BrandMark variant="sidebar" />
      </div>

      <nav className="sidebar-nav">
        {NAV_ITEMS.filter((item) => hasRole(user, item.role)).map((item) => (
          <SidebarLink key={item.to} item={item} />
        ))}
        {CUSTOMER_SITE_URL && (
          <a
            href={CUSTOMER_SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="sidebar-link sidebar-link--external"
            aria-label="View customer site (opens in a new tab)"
          >
            <Icon name="external-link" />
            <span>View customer site</span>
          </a>
        )}
      </nav>
    </aside>
  )
}

export default Sidebar
