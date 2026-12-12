import { useEffect, useState } from 'react'
import { inviteStaff, listStaff, resetStaffPasskey, updateStaff } from '../../api/staff'
import ConfirmModal from '../../components/ConfirmModal'
import Icon from '../../components/Icon'
import Modal from '../../components/Modal'
import StatusBadge from '../../components/StatusBadge'
import { useAuth } from '../../context/useAuth'
import { formatDate, friendlyError } from '../../utils/format'
import '../../pages/Dealers.css'

// Atoloan staff accounts (atoloans-auth). Staff sign in with a password, then a passkey: a
// new member gets an emailed invite link (single use, 72 hours) to set up both.

function InviteModal({ onClose, onInvited }) {
  const [form, setForm] = useState({ email: '', name: '' })
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  const change = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }))

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      onInvited(await inviteStaff({ email: form.email.trim(), name: form.name.trim() }))
    } catch (err) {
      setError(friendlyError(err))
      setSaving(false)
    }
  }

  return (
    <Modal title="Invite Staff Member" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        {error && (
          <div className="modal-error" role="alert">
            {error}
          </div>
        )}
        <label className="field-label" htmlFor="staff-name">
          Name
        </label>
        <input id="staff-name" className="field-input" value={form.name} onChange={change('name')} required />

        <label className="field-label" htmlFor="staff-email">
          Email
        </label>
        <input
          id="staff-email"
          type="email"
          className="field-input"
          value={form.email}
          onChange={change('email')}
          autoComplete="off"
          required
        />
        <p className="dealers-field-hint dealers-field-hint--block">
          They&apos;ll get an email with a link to choose a password and create a passkey. It works once, for 72 hours.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Sending…' : 'Send Invite'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function StaffRow({ member, isSelf, onDeactivate, onActivate, onReset }) {
  const label = member.name || member.email
  return (
    <tr className="dealers-row">
      <td>
        <p className="applications-name">
          {member.name || '—'}
          {isSelf && <span className="dealers-you"> (you)</span>}
        </p>
      </td>
      <td>{member.email}</td>
      <td>{member.passkeys >= 1 ? 'Set up' : 'Invite pending'}</td>
      <td>
        {member.last_login_at ? formatDate(member.last_login_at) : <span className="applications-subtext">Never signed in</span>}
      </td>
      <td>
        <StatusBadge status={member.active ? 'Active' : 'Inactive'} />
      </td>
      <td>
        {!isSelf && (
          <div className="dealers-actions">
            <button
              type="button"
              className="dealers-icon-btn"
              title="Reset sign-in"
              aria-label={`Reset sign-in for ${label}`}
              onClick={() => onReset(member)}
            >
              <Icon name="shield-check" />
            </button>
            {member.active ? (
              <button
                type="button"
                className="dealers-icon-btn dealers-icon-btn--danger"
                title="Deactivate"
                aria-label={`Deactivate ${label}`}
                onClick={() => onDeactivate(member)}
              >
                <Icon name="ban" />
              </button>
            ) : (
              <button
                type="button"
                className="dealers-icon-btn"
                title="Reactivate"
                aria-label={`Reactivate ${label}`}
                onClick={() => onActivate(member)}
              >
                <Icon name="undo" />
              </button>
            )}
          </div>
        )}
      </td>
    </tr>
  )
}

function Staff() {
  const { user } = useAuth()
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [modal, setModal] = useState(null) // { type: 'invite' | 'deactivate' | 'reactivate' | 'reset', member? }

  useEffect(() => {
    let cancelled = false
    listStaff()
      .then((data) => !cancelled && setStaff(data))
      .catch((err) => !cancelled && setError(friendlyError(err)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [])

  const upsert = (saved) =>
    setStaff((prev) =>
      prev.some((m) => m.staff_id === saved.staff_id) ? prev.map((m) => (m.staff_id === saved.staff_id ? saved : m)) : [...prev, saved]
    )
  const close = () => setModal(null)

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Staff</h1>
          <p>Atoloan staff who can use this site. Each signs in with their own password and passkey.</p>
        </div>
        <div className="page-header-actions">
          <button type="button" className="btn btn-primary" onClick={() => setModal({ type: 'invite' })}>
            <Icon name="plus" /> Invite Staff Member
          </button>
        </div>
      </div>

      {notice && (
        <p className="dealers-notice" role="status">
          {notice}
        </p>
      )}

      <div className="card dealers-card">
        {loading ? (
          <p className="qr-code-note">Loading staff…</p>
        ) : error ? (
          <div className="empty-state">
            <span className="empty-state-icon">
              <Icon name="alert-triangle" />
            </span>
            <h3>Couldn&apos;t load staff</h3>
            <p>{error}</p>
          </div>
        ) : (
          <div className="applications-table-wrap">
            <table className="applications-table dealers-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Sign-in</th>
                  <th scope="col">Last Sign-in</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {staff.map((member) => (
                  <StaffRow
                    key={member.staff_id}
                    member={member}
                    isSelf={member.staff_id === user.staff_id}
                    onDeactivate={(m) => setModal({ type: 'deactivate', member: m })}
                    onActivate={(m) => setModal({ type: 'reactivate', member: m })}
                    onReset={(m) => setModal({ type: 'reset', member: m })}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal?.type === 'invite' && (
        <InviteModal
          onClose={close}
          onInvited={(saved) => {
            upsert(saved)
            setNotice(`Invite sent to ${saved.email}; the link works once for 72 hours.`)
            close()
          }}
        />
      )}
      {modal?.type === 'deactivate' && (
        <ConfirmModal
          title="Deactivate Staff Member"
          confirmLabel="Deactivate"
          busyLabel="Deactivating…"
          tone="danger"
          onClose={close}
          onConfirm={async () => {
            upsert(await updateStaff(modal.member.staff_id, { active: false }))
            close()
          }}
        >
          <p>
            <strong>{modal.member.name || modal.member.email}</strong> will be signed out everywhere and can&apos;t sign in
            until reactivated.
          </p>
        </ConfirmModal>
      )}
      {modal?.type === 'reactivate' && (
        <ConfirmModal
          title="Reactivate Staff Member"
          confirmLabel="Reactivate"
          busyLabel="Reactivating…"
          onClose={close}
          onConfirm={async () => {
            upsert(await updateStaff(modal.member.staff_id, { active: true }))
            close()
          }}
        >
          <p>
            <strong>{modal.member.name || modal.member.email}</strong> can sign in again with their password and passkey.
          </p>
        </ConfirmModal>
      )}
      {modal?.type === 'reset' && (
        <ConfirmModal
          title="Reset Sign-in"
          confirmLabel="Reset Sign-in"
          busyLabel="Resetting…"
          tone="danger"
          onClose={close}
          onConfirm={async () => {
            await resetStaffPasskey(modal.member.staff_id)
            upsert({ ...modal.member, passkeys: 0 })
            setNotice(`New invite sent to ${modal.member.email}; the link works once for 72 hours.`)
            close()
          }}
        >
          <p>
            This clears <strong>{modal.member.name || modal.member.email}</strong>&apos;s password, removes their
            passkeys, signs them out everywhere and emails them a new invite link to set up both again.
          </p>
        </ConfirmModal>
      )}
    </div>
  )
}

export default Staff
