// Dealers sign in at auth.<domain>, through the gateway (oauth2-proxy) on dealer-api.<domain>.
// It keeps the session and adds the dealer's access token to every API call; this site
// never sees a password. Locally there is no gateway: see the README.

const apiUrl = () => import.meta.env.VITE_API_URL ?? ''

// The gateway only sends people back to this site (whitelist_domains)
export function gatewaySignInUrl() {
  return `${apiUrl()}/oauth2/start?rd=${encodeURIComponent(`${window.location.origin}/dashboard`)}`
}

// Ends the gateway session and the sign-in session at auth.<domain>
export function gatewaySignOutUrl() {
  return `${apiUrl()}/oauth2/sign_out?rd=${encodeURIComponent(`${window.location.origin}/login`)}`
}

// Full-page navigation, in one place so tests can watch it (jsdom can't replace location)
export const browser = { assign: (url) => window.location.assign(url) }
