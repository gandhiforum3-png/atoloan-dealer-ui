import './index.css'
import './styles/shared.css'

// One codebase, two sites (VITE_SITE, a build arg): Dealer Hub for dealerships, and the
// staff site for Atoloan staff at admin.<domain>. Each build only loads its own app.
if (import.meta.env.VITE_SITE === 'admin') {
  import('./admin/mount.jsx')
} else {
  import('./mount.jsx')
}
