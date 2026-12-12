import { formatDate } from './format'

// A user's passkey (their second factor, kept by atoloans-auth) as one label and a badge tone.
// `passkeys` is a count, or null when atoloans-auth couldn't say; `deadline` is when a user
// without one must have set it up.
export function passkeyStatus(passkeys, deadline, now = new Date()) {
  if (passkeys === null || passkeys === undefined) return { label: '—', tone: null }
  if (passkeys >= 1) return { label: 'Set up', tone: 'active' }
  if (deadline) {
    return new Date(deadline) > now
      ? { label: `Not set up · due ${formatDate(deadline)}`, tone: 'pending' }
      : { label: 'Overdue', tone: 'declined' }
  }
  return { label: 'Not set up', tone: 'pending' }
}
