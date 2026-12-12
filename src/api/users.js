import { apiFetch } from './client'

// The signed-in owner's own dealership (dealer-hub, owners only)

export function listUsers() {
  return apiFetch('/dealership/users')
}

// → the new user, with `temporary_password` (shown once)
export function createUser({ email, name, role }) {
  return apiFetch('/dealership/users', {
    method: 'POST',
    body: JSON.stringify({ email, name, role }),
  })
}

// { role?, active? } → the user; 409 when it would leave the dealership without an active owner
export function updateUser(userId, changes) {
  return apiFetch(`/dealership/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  })
}

// → { temporary_password } (shown once)
export function resetUserPassword(userId) {
  return apiFetch(`/dealership/users/${encodeURIComponent(userId)}/reset-password`, { method: 'POST' })
}

// Deletes the user's passkeys and ends their sessions; they set one up again at their next
// sign-in. 409 for yourself, 503 when it couldn't be done right now.
export function resetUserPasskeys(userId) {
  return apiFetch(`/dealership/users/${encodeURIComponent(userId)}/reset-passkeys`, { method: 'POST' })
}
