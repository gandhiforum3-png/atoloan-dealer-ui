import { ApiError } from '../api/client'

export const NOT_ALLOWED =
  import.meta.env.VITE_SITE === 'admin'
    ? "You don't have access to this."
    : "You don't have access to this. Ask your dealership's owner if you need it."

export function friendlyError(err) {
  if (!(err instanceof ApiError)) return 'Unable to reach the server. Is the backend running?'
  // 403: signed in, but this user's role can't do it (dealer-hub checks every request)
  return err.status === 403 ? NOT_ALLOWED : err.message
}

export function formatDate(value) {
  return value ? new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—'
}

export function formatDateTime(value) {
  return value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—'
}

export const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

export function customerName(customer) {
  return `${customer.first_name || ''} ${customer.last_name || ''}`.trim() || customer.email
}
