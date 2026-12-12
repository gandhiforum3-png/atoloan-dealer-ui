import { useState } from 'react'
import { updateCustomer } from '../../api/customers'
import Modal from '../../components/Modal'
import useZipLookup from '../../hooks/useZipLookup'
import { friendlyError } from '../../utils/format'

const FIELDS = [
  { name: 'first_name', label: 'First name' },
  { name: 'last_name', label: 'Last name' },
  { name: 'phone_number', label: 'Phone', type: 'tel', error: 'Enter a 10-digit phone number.', rule: /^\d{10}$/u },
  { name: 'address', label: 'Street address' },
  // ZIP first: a full ZIP fills in city and state
  { name: 'zipcode', label: 'ZIP code', inputMode: 'numeric', maxLength: 5, error: 'Enter a 5-digit ZIP code.', rule: /^\d{5}$/u },
  { name: 'city', label: 'City' },
  { name: 'state', label: 'State', maxLength: 2, error: 'Use the 2-letter state code, like CA.', rule: /^[A-Z]{2}$/u },
]

function normalise(name, value) {
  const trimmed = (value || '').trim()
  if (name === 'phone_number') return trimmed.replace(/\D/gu, '')
  if (name === 'state') return trimmed.toUpperCase()
  return trimmed
}

// Correct a customer's contact details on their behalf (audited server-side).
function CustomerEditModal({ customer, onClose, onSaved }) {
  const [values, setValues] = useState(() => Object.fromEntries(FIELDS.map(({ name }) => [name, customer[name] || ''])))
  const [invalid, setInvalid] = useState({})
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const zipLookup = useZipLookup()
  const [fromZip, setFromZip] = useState({ city: '', state: '' })

  const lookUpZip = async (zip) => {
    const place = await zipLookup.lookUp(zip)
    if (!place || place.invalid) return
    setFromZip(place)
    setValues((prev) => ({ ...prev, city: place.city || prev.city, state: place.state || prev.state }))
    setInvalid((prev) => ({ ...prev, zipcode: false, city: false, state: false }))
  }

  const handleChange = (name) => (event) => {
    if (name !== 'zipcode') {
      setValues((prev) => ({ ...prev, [name]: event.target.value }))
      return
    }
    const zip = event.target.value.replace(/\D/gu, '').slice(0, 5)
    setValues((prev) => ({ ...prev, zipcode: zip }))
    if (zip.length === 5) {
      lookUpZip(zip)
    } else {
      zipLookup.reset() // drop any lookup still in flight
    }
  }

  // What shows under a field: its error, the ZIP check, or where city/state came from
  const messageFor = (name, error) => {
    if (invalid[name]) return { error: true, text: error }
    if (name === 'zipcode' && zipLookup.status === 'invalid') return { error: true, text: 'Enter a valid 5-digit ZIP code.' }
    if (name === 'zipcode' && zipLookup.status === 'checking') return { text: 'Checking…' }
    if ((name === 'city' || name === 'state') && fromZip[name] && values[name] === fromZip[name]) {
      return { text: 'Filled in from the ZIP code' }
    }
    return null
  }

  async function handleSubmit(event) {
    event.preventDefault()
    // Only what the admin edited: an untouched legacy value (e.g. state
    // "California") must not block saving an unrelated fix
    const changes = Object.fromEntries(
      FIELDS.map(({ name }) => [name, normalise(name, values[name])]).filter(
        ([name, value]) => value !== '' && value !== normalise(name, customer[name])
      )
    )
    const bad = FIELDS.filter(({ name, rule }) => rule && changes[name] !== undefined && !rule.test(changes[name]))
    setInvalid(Object.fromEntries(bad.map(({ name }) => [name, true])))
    if (bad.length) return
    if (zipLookup.status === 'invalid' || zipLookup.status === 'checking') return
    if (Object.keys(changes).length === 0) {
      onClose() // nothing edited: nothing to save or audit
      return
    }

    setSaving(true)
    setError(null)
    try {
      onSaved(await updateCustomer(customer.id, changes))
    } catch (err) {
      setError(friendlyError(err))
      setSaving(false)
    }
  }

  return (
    <Modal title="Edit customer details" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="modal-error" role="alert">
            {error}
          </div>
        )}
        <p className="dealers-field-hint dealers-field-hint--block">
          Sign-in email <strong>{customer.email}</strong> can&apos;t be changed. Every edit is recorded in the audit log.
        </p>
        {FIELDS.map(({ name, label, error, type, inputMode, maxLength }) => {
          const message = messageFor(name, error)
          return (
            <div key={name}>
              <label className="field-label" htmlFor={`customer-${name}`}>
                {label}
              </label>
              <input
                id={`customer-${name}`}
                className="field-input"
                value={values[name]}
                onChange={handleChange(name)}
                aria-invalid={message?.error ? 'true' : undefined}
                aria-describedby={message ? `customer-${name}-message` : undefined}
                type={type}
                inputMode={inputMode}
                maxLength={maxLength}
              />
              {message && (
                <p id={`customer-${name}-message`} className={message.error ? 'field-error' : 'field-helper'}>
                  {message.text}
                </p>
              )}
            </div>
          )
        })}
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default CustomerEditModal
