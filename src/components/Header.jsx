import './Header.css'
import Icon from './Icon'
import { roleLabel } from '../utils/roles'

// `subtitle`: what the person is here ("<dealership> · <role>", or "Atoloan staff")
function Header({ user, subtitle, onLogout }) {
  const displayName = user.name || user.email || ''
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()

  return (
    <header className="app-header">
      <div className="app-header-actions">
        <div className="app-header-user">
          <span className="app-header-avatar" aria-hidden="true">
            {initials}
          </span>
          <div>
            <p className="app-header-user-name">{displayName}</p>
            <p className="app-header-user-org">{subtitle ?? `${user.dealership_name} · ${roleLabel(user.role)}`}</p>
          </div>
        </div>
        <button type="button" className="icon-button" aria-label="Log out" onClick={onLogout}>
          <Icon name="log-out" />
        </button>
      </div>
    </header>
  )
}

export default Header
