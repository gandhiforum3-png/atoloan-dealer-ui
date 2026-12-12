import { useEffect, useState } from 'react'
import { createUser, listUsers, resetUserPasskeys, resetUserPassword, updateUser } from '../api/users'
import ConfirmModal from '../components/ConfirmModal'
import Icon from '../components/Icon'
import Modal from '../components/Modal'
import PasskeyStatus from '../components/PasskeyStatus'
import StatusBadge from '../components/StatusBadge'
import { useAuth } from '../context/useAuth'
import { formatDate, friendlyError } from '../utils/format'
import { ROLE_HINTS, ROLE_LABELS, ROLES, roleLabel } from '../utils/roles'
import './Dealers.css'

const EMPTY_FORM = { email: '', name: '', role: 'staff' }

function AddUserModal({ onClose, onCreated }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  const change = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }))

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      onCreated(await createUser({ ...form, email: form.email.trim(), name: form.name.trim() }))
    } catch (err) {
      setError(friendlyError(err))
      setSaving(false)
    }
  }

  return (
    <Modal title="Add User" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        {error && (
          <div className="modal-error" role="alert">
            {error}
          </div>
        )}
        <label className="field-label" htmlFor="user-name">
          Name
        </label>
        <input id="user-name" className="field-input" value={form.name} onChange={change('name')} required />

        <label className="field-label" htmlFor="user-email">
          Email
        </label>
        <input
          id="user-email"
          type="email"
          className="field-input"
          value={form.email}
          onChange={change('email')}
          autoComplete="off"
          required
        />

        <label className="field-label" htmlFor="user-role">
          Role
        </label>
        <select id="user-role" className="field-input" value={form.role} onChange={change('role')}>
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </select>
        <p className="dealers-field-hint dealers-field-hint--block">{ROLE_HINTS[form.role]}</p>

        <p className="dealers-field-hint dealers-field-hint--block">
          A one-time password is generated when you save. They choose their own at first sign-in.
        </p>

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Adding…' : 'Add User'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function TemporaryPasswordModal({ title, user, password, onClose }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(password)
      setCopied(true)
    } catch {
      // Clipboard can be unavailable (permissions, insecure context): the password stays on screen
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <p className="dealers-modal-copy">
        Share this one-time password with <strong>{user.name || user.email}</strong> ({user.email}) securely — in
        person or by phone, not by email. It won&apos;t be shown again, and they&apos;ll set their own password at
        first sign-in.
      </p>
      <div className="dealers-password-row">
        <code className="dealers-password-value">{password}</code>
        <button type="button" className="btn btn-secondary" onClick={handleCopy}>
          <Icon name={copied ? 'check' : 'copy'} />
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Done
        </button>
      </div>
    </Modal>
  )
}

function UserRow({ member, isSelf, busy, onRoleChange, onDeactivate, onActivate, onResetPassword, onResetPasskeys }) {
  const label = member.name || member.email
  return (
    <tr className="dealers-row">
      <td>
        <p className="applications-name">
          {label}
          {isSelf && <span className="dealers-you"> (you)</span>}
        </p>
        <p className="applications-subtext">{member.email}</p>
      </td>
      <td>
        {isSelf ? (
          // An owner changing their own role could lock themselves out of this page
          <span title="Ask another owner to change your role">{roleLabel(member.role)}</span>
        ) : (
          <select
            className="field-input users-role-select"
            aria-label={`Role for ${label}`}
            value={member.role}
            disabled={busy || !member.active}
            onChange={(event) => onRoleChange(member, event.target.value)}
          >
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        )}
      </td>
      <td>
        <StatusBadge status={member.active ? 'Active' : 'Inactive'} />
      </td>
      <td>
        <PasskeyStatus passkeys={member.passkeys} deadline={member.passkey_deadline} />
      </td>
      <td>
        {member.last_login_at ? (
          formatDate(member.last_login_at)
        ) : (
          <span className="applications-subtext">Never signed in</span>
        )}
        {member.must_change_password && member.last_login_at && (
          <p className="applications-subtext">Temporary password</p>
        )}
      </td>
      <td>
        <div className="dealers-actions">
          <button
            type="button"
            className="dealers-icon-btn"
            title="Reset password"
            aria-label={`Reset password for ${label}`}
            onClick={() => onResetPassword(member)}
          >
            <Icon name="key" />
          </button>
          {/* Not for yourself (another owner must), nor when there's nothing to reset */}
          {!isSelf && member.passkeys > 0 && (
            <button
              type="button"
              className="dealers-icon-btn"
              title="Reset passkey"
              aria-label={`Reset passkey for ${label}`}
              onClick={() => onResetPasskeys(member)}
            >
              <Icon name="shield-check" />
            </button>
          )}
          {member.active ? (
            <button
              type="button"
              className="dealers-icon-btn dealers-icon-btn--danger"
              title={isSelf ? "You can't deactivate yourself" : 'Deactivate'}
              aria-label={`Deactivate ${label}`}
              onClick={() => onDeactivate(member)}
              disabled={isSelf}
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
      </td>
    </tr>
  )
}

// Owners manage who in their dealership can sign in, and what each person can do.
function Users() {
  const { user } = useAuth()
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [actionError, setActionError] = useState(null) // e.g. the last-owner 409 from a role change
  const [busyId, setBusyId] = useState(null)
  const [modal, setModal] = useState(null) // { type: 'add' | 'deactivate' | 'reactivate' | 'reset' | 'password', ... }

  useEffect(() => {
    let cancelled = false
    listUsers()
      .then((data) => !cancelled && setMembers(data))
      .catch((err) => !cancelled && setLoadError(friendlyError(err)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [])

  function upsert(saved) {
    // Never keep a one-time password in list state
    const { temporary_password: _omit, ...member } = saved
    setMembers((prev) =>
      prev.some((m) => m.user_id === member.user_id)
        ? prev.map((m) => (m.user_id === member.user_id ? member : m))
        : [...prev, member]
    )
  }

  async function changeRole(member, role) {
    setActionError(null)
    setBusyId(member.user_id)
    try {
      upsert(await updateUser(member.user_id, { role }))
    } catch (err) {
      setActionError(friendlyError(err))
    } finally {
      setBusyId(null)
    }
  }

  const close = () => setModal(null)

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Users</h1>
          <p>Who at {user.dealership_name} can sign in, and what each person can do.</p>
        </div>
        <div className="page-header-actions">
          <button type="button" className="btn btn-primary" onClick={() => setModal({ type: 'add' })}>
            <Icon name="plus" /> Add User
          </button>
        </div>
      </div>

      <div className="card dealers-card">
        {actionError && (
          <div className="modal-error users-action-error" role="alert">
            {actionError}
          </div>
        )}
        {loading ? (
          <p className="qr-code-note">Loading users…</p>
        ) : loadError ? (
          <div className="empty-state">
            <span className="empty-state-icon">
              <Icon name="alert-triangle" />
            </span>
            <h3>Couldn&apos;t load users</h3>
            <p>{loadError}</p>
          </div>
        ) : (
          <div className="applications-table-wrap">
            <table className="applications-table dealers-table">
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col">Role</th>
                  <th scope="col">Access</th>
                  <th scope="col">Passkey</th>
                  <th scope="col">Last Login</th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => (
                  <UserRow
                    key={member.user_id}
                    member={member}
                    isSelf={member.user_id === user.user_id}
                    busy={busyId === member.user_id}
                    onRoleChange={changeRole}
                    onDeactivate={(m) => setModal({ type: 'deactivate', member: m })}
                    onActivate={(m) => setModal({ type: 'reactivate', member: m })}
                    onResetPassword={(m) => setModal({ type: 'reset', member: m })}
                    onResetPasskeys={(m) => setModal({ type: 'reset-passkeys', member: m })}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="dealers-field-hint dealers-field-hint--block">
          Owner: {ROLE_HINTS.owner} Manager: {ROLE_HINTS.manager} Staff: {ROLE_HINTS.staff}
        </p>
      </div>

      {modal?.type === 'add' && (
        <AddUserModal
          onClose={close}
          onCreated={(created) => {
            upsert(created)
            setModal({ type: 'password', title: 'User Added', member: created, password: created.temporary_password })
          }}
        />
      )}
      {modal?.type === 'deactivate' && (
        <ConfirmModal
          title="Deactivate User"
          confirmLabel="Deactivate"
          busyLabel="Deactivating…"
          tone="danger"
          onClose={close}
          onConfirm={async () => {
            upsert(await updateUser(modal.member.user_id, { active: false }))
            close()
          }}
        >
          <strong>{modal.member.name || modal.member.email}</strong> won&apos;t be able to sign in until reactivated,
          and any session they have open stops working.
        </ConfirmModal>
      )}
      {modal?.type === 'reactivate' && (
        <ConfirmModal
          title="Reactivate User"
          confirmLabel="Reactivate"
          busyLabel="Reactivating…"
          tone="primary"
          onClose={close}
          onConfirm={async () => {
            upsert(await updateUser(modal.member.user_id, { active: true }))
            close()
          }}
        >
          <strong>{modal.member.name || modal.member.email}</strong> will be able to sign in again with their existing
          password.
        </ConfirmModal>
      )}
      {modal?.type === 'reset' && (
        <ConfirmModal
          title="Reset Password"
          confirmLabel="Reset Password"
          busyLabel="Resetting…"
          tone="primary"
          onClose={close}
          onConfirm={async () => {
            const { temporary_password } = await resetUserPassword(modal.member.user_id)
            setModal({ type: 'password', title: 'Password Reset', member: modal.member, password: temporary_password })
          }}
        >
          Generate a new one-time password for <strong>{modal.member.name || modal.member.email}</strong>? Their
          current password and every open session stop working.
        </ConfirmModal>
      )}
      {modal?.type === 'reset-passkeys' && (
        <ConfirmModal
          title="Reset Passkey"
          confirmLabel="Reset Passkey"
          busyLabel="Resetting…"
          tone="primary"
          onClose={close}
          onConfirm={async () => {
            await resetUserPasskeys(modal.member.user_id)
            upsert({ ...modal.member, passkeys: 0, passkey_deadline: null })
            close()
          }}
        >
          Remove <strong>{modal.member.name || modal.member.email}</strong>&apos;s passkeys? They&apos;re signed out
          everywhere, and at their next sign-in they confirm a code we email them, then set up a new passkey. Use this
          when they&apos;ve lost their phone or computer.
        </ConfirmModal>
      )}
      {modal?.type === 'password' && (
        <TemporaryPasswordModal title={modal.title} user={modal.member} password={modal.password} onClose={close} />
      )}
    </div>
  )
}

export default Users
