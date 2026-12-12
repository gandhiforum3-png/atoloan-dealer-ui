import StatusBadge from './StatusBadge'
import { passkeyStatus } from '../utils/passkeys'

// "Set up", "Not set up · due <date>", "Overdue", or "—" when unknown
function PasskeyStatus({ passkeys, deadline }) {
  const { label, tone } = passkeyStatus(passkeys, deadline)
  if (!tone) return <span className="applications-subtext" title="Passkey status unavailable">{label}</span>
  return <StatusBadge status={label} tone={tone} />
}

export default PasskeyStatus
