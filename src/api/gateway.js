// People sign in at auth.<domain>, through their site's gateway (oauth2-proxy) on its API host:
// dealer-api.<domain> for Dealer Hub, admin-api.<domain> for the staff site (VITE_API_URL).
// It keeps the session and adds the access token to every API call; this site never sees a
// password or a passkey. Locally there is no gateway: see the README.

const apiUrl = () => import.meta.env.VITE_API_URL ?? ''

// The gateway only sends people back to this site (whitelist_domains)
export function gatewaySignInUrl(next = '/dashboard') {
  return `${apiUrl()}/oauth2/start?rd=${encodeURIComponent(`${window.location.origin}${next}`)}`
}

// Ends the gateway session and the sign-in session at auth.<domain>, then back to /login,
// which says so and waits for a click (SIGNED_OUT) instead of starting a sign-in at once:
// that would race the sign-in session's ending and fail at the gateway (403).
export const SIGNED_OUT = 'signed_out'
export function gatewaySignOutUrl() {
  return `${apiUrl()}/oauth2/sign_out?rd=${encodeURIComponent(`${window.location.origin}/login?${SIGNED_OUT}=1`)}`
}

// Full-page navigation, in one place so tests can watch it (jsdom can't replace location)
export const browser = { assign: (url) => window.location.assign(url) }

// Each site's /login goes straight to the sign-in form, once: back here signed out within
// RETRY_MS of that (Back from the sign-in form, or a session cookie that didn't stick) and
// the page stays, with a button, instead of bouncing again or looping. Per site: each has
// its own origin, so its own sessionStorage.
const STARTED_KEY = 'atoloans.signInStarted'
export const RETRY_MS = 2 * 60 * 1000

export function signInRecentlyStarted() {
  const at = Number(window.sessionStorage.getItem(STARTED_KEY) || 0)
  return at > 0 && Date.now() - at < RETRY_MS
}

export function startSignIn(next) {
  window.sessionStorage.setItem(STARTED_KEY, String(Date.now()))
  browser.assign(gatewaySignInUrl(next))
}

export function clearSignInStarted() {
  window.sessionStorage.removeItem(STARTED_KEY)
}
