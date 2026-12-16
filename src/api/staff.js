import { apiFetch } from './client'

// The staff site (admin.<domain>), through dealer-hub on admin-api.<domain>. Staff accounts
// themselves live in atoloans-auth; dealer-hub passes these on.

// Who is signed in: {staff_id, email, name?}; 401 when not
export function getCurrentStaff() {
  return apiFetch('/admin/me')
}

export function listStaff() {
  return apiFetch('/admin/staff')
}

// Creates the account and emails a single-use invite link (72 hours) to choose a password and create a passkey
export function inviteStaff({ email, name }) {
  return apiFetch('/admin/staff', { method: 'POST', body: JSON.stringify({ email, name }) })
}

export function updateStaff(staffId, fields) {
  return apiFetch(`/admin/staff/${encodeURIComponent(staffId)}`, { method: 'PATCH', body: JSON.stringify(fields) })
}

// Removes their passkeys, signs them out everywhere and emails a new invite link
export function resetStaffPasskey(staffId) {
  return apiFetch(`/admin/staff/${encodeURIComponent(staffId)}/reset`, { method: 'POST' })
}
