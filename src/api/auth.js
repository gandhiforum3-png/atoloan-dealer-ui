import { apiFetch } from './client'
import { browser, gatewaySignOutUrl, usesGateway } from './gateway'

export function login(email, password) {
  return apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function getCurrentUser() {
  return apiFetch('/auth/me')
}

export function changePassword(currentPassword, newPassword) {
  return apiFetch('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  })
}

// Gateway: the browser leaves for the gateway's sign-out, which ends both sessions and
// comes back to /login, so there is nothing to wait for here.
export function logout() {
  if (usesGateway()) {
    browser.assign(gatewaySignOutUrl())
    return Promise.resolve(null)
  }
  return apiFetch('/auth/logout', { method: 'POST' })
}
