// How dealers sign in (VITE_AUTH_MODE):
//   cookie   (default) this site's password form; dealer-hub sets its session cookie
//   gateway  the sign-in pages at auth.<domain>, reached through the gateway (oauth2-proxy)
//            on dealer-api.<domain>, which keeps the session and adds the access token to
//            every API call. Needs the deployed ingress: locally, use cookie.
// Read on every call so tests can switch it.
export function usesGateway() {
  return import.meta.env.VITE_AUTH_MODE === 'gateway'
}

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
