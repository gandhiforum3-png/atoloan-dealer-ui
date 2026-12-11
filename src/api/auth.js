import { apiFetch } from './client'
import { browser, gatewaySignOutUrl } from './gateway'

export function getCurrentUser() {
  return apiFetch('/auth/me')
}

export function changePassword(currentPassword, newPassword) {
  return apiFetch('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  })
}

// The browser leaves for the gateway's sign-out, which ends both sessions and comes back
// to /login, so there is nothing to wait for here.
export function logout() {
  browser.assign(gatewaySignOutUrl())
  return Promise.resolve(null)
}
