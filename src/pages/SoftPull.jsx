import { useState } from 'react'
import { US_STATES } from '../data/usStates'
import { VEHICLE_TYPES } from '../data/vehicleTypes'
import { CREDIT_BUREAUS, DEFAULT_BUREAU, bureauLabel } from '../data/creditBureaus'
import { submitSoftPull } from '../api/softPull'
import { ApiError } from '../api/client'
import { useAuth } from '../context/useAuth'
import useZipLookup from '../hooks/useZipLookup'
import './SoftPull.css'
import Icon from '../components/Icon'
import CreditReportModal from '../components/CreditReportModal'

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  street: '',
  city: '',
  state: '',
  zip: '',
  vehicleType: '',
  vehiclePrice: '',
  downPayment: '',
  bureau: DEFAULT_BUREAU,
}

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
const isValidPhone = (phone) => phone.replace(/\D/g, '').length >= 10
const digitsOnly = (value) => value.replace(/\D/g, '')

function friendlyError(err) {
  return err instanceof ApiError ? err.message : 'Unable to reach the server. Is the backend running?'
}

function buildPayload(form, consent) {
  const answers = { 'vehicle-type': form.vehicleType }
  if (form.vehiclePrice.trim()) {
    answers['vehicle-price'] = form.vehiclePrice.trim()
  }
  if (form.downPayment.trim()) {
    answers['down-payment'] = form.downPayment.trim()
  }

  return {
    contactInfo: {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      address: form.street.trim(),
      city: form.city.trim(),
      state: form.state,
      zip: form.zip.trim(),
    },
    answers,
    bureau: form.bureau,
    // The dealer's certification that the applicant consented (FCRA) — the
    // backend refuses the pull without it and records the time.
    consent,
  }
}

// The boxes above the lender list. 700Credit sends a tier only with its
// Decisioning Levels feature, and a score range only instead of the exact
// score — so anything it didn't send is left out, and the tier falls back to
// the one our best lender match is priced at.
function resultFacts(prequal, bestBank) {
  const facts = [{ label: 'Credit Score', value: prequal.score ?? '—', note: bureauLabel(prequal.bureau) }]
  if (prequal.tier) {
    facts.push({ label: 'Tier', value: prequal.tier })
  } else if (bestBank?.tier_name) {
    facts.push({ label: 'Lender Tier', value: bestBank.tier_name, note: bestBank.bank_name })
  }
  if (prequal.score_range) {
    facts.push({ label: 'Score Range', value: prequal.score_range })
  }
  return facts
}

function SoftPull() {
  const { user } = useAuth()
  const [form, setForm] = useState(EMPTY_FORM)
  const [consent, setConsent] = useState(false)
  const [status, setStatus] = useState('idle') // idle | loading | done
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [reportOpen, setReportOpen] = useState(false)
  // What the last pull was sent with, to say why no lender matched
  const [sent, setSent] = useState(null)

  // ZIP first: a full ZIP looks up city and state (only the newest lookup applies).
  // `fromZip` remembers what the lookup filled in, to label those fields.
  const zipLookup = useZipLookup()
  const [fromZip, setFromZip] = useState({ city: '', state: '' })

  const updateField = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }))
  }

  const lookUpZip = async (zip) => {
    const place = await zipLookup.lookUp(zip)
    if (!place || place.invalid) return
    // A code missing from the list (e.g. a territory) is left for the dealer to pick
    const state = US_STATES.includes(place.state) ? place.state : ''
    setFromZip({ city: place.city, state })
    setForm((prev) => ({ ...prev, city: place.city || prev.city, state: state || prev.state }))
  }

  const handleZipChange = (event) => {
    const zip = digitsOnly(event.target.value).slice(0, 5)
    setForm((prev) => ({ ...prev, zip }))
    if (zip.length === 5) {
      lookUpZip(zip)
    } else {
      zipLookup.reset() // drop any lookup still in flight
    }
  }

  const zipInvalid = zipLookup.status === 'invalid'
  const zipChecking = zipLookup.status === 'checking'
  const cityFromZip = Boolean(fromZip.city) && form.city === fromZip.city
  const stateFromZip = Boolean(fromZip.state) && form.state === fromZip.state

  const canSubmit =
    consent &&
    form.firstName &&
    form.lastName &&
    isValidEmail(form.email) &&
    isValidPhone(form.phone) &&
    form.street &&
    form.city &&
    form.state &&
    /^\d{5}$/.test(form.zip) &&
    !zipInvalid &&
    !zipChecking &&
    form.vehicleType

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!canSubmit) return

    setStatus('loading')
    setError(null)
    setResult(null)
    setReportOpen(false)

    try {
      const data = await submitSoftPull(buildPayload(form, consent))
      setSent({ price: Number(form.vehiclePrice) || 0, down: Number(form.downPayment) || 0 })
      setResult(data)
      setStatus('done')
    } catch (err) {
      setError(friendlyError(err))
      setStatus('idle')
    }
  }

  const prequal = result?.prequal
  const matchedBanks = result?.matched_banks ?? []
  const hasReport = Boolean(result?.credit_report || result?.application_id)
  const noMatchReason = !sent?.price
    ? 'Add the vehicle price to match lenders: the loan amount they match on is the price less the down payment.'
    : sent.down >= sent.price
      ? 'The down payment covers the vehicle price, so there is no loan amount to match lenders on.'
      : 'No lender in your network matches this applicant’s credit score, loan amount and vehicle. ' +
        'Lenders are added on the Bank Network page.'

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Run Soft Pull</h1>
          <p>Pulls basic credit data instantly without affecting the applicant&apos;s credit score.</p>
        </div>
      </div>

      <form className="card soft-pull-form" onSubmit={handleSubmit}>
        <h2>Applicant Information</h2>

        <div className="soft-pull-grid soft-pull-grid--2">
          <div>
            <label className="field-label" htmlFor="firstName">
              First Name
            </label>
            <input
              id="firstName"
              className="field-input"
              value={form.firstName}
              onChange={updateField('firstName')}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="lastName">
              Last Name
            </label>
            <input
              id="lastName"
              className="field-input"
              value={form.lastName}
              onChange={updateField('lastName')}
            />
          </div>
        </div>

        <div className="soft-pull-grid soft-pull-grid--2">
          <div>
            <label className="field-label" htmlFor="email">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              className="field-input"
              placeholder="e.g. name@email.com"
              value={form.email}
              onChange={updateField('email')}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="phone">
              Phone Number
            </label>
            <input
              id="phone"
              type="tel"
              className="field-input"
              placeholder="e.g. (310) 555-0148"
              value={form.phone}
              onChange={updateField('phone')}
            />
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="street">
            Street Address
          </label>
          <input
            id="street"
            className="field-input"
            placeholder="Street and unit number"
            value={form.street}
            onChange={updateField('street')}
          />
        </div>

        {/* ZIP first: city and state are filled in from it */}
        <div className="soft-pull-grid soft-pull-grid--3">
          <div>
            <label className="field-label" htmlFor="zip">
              ZIP Code
            </label>
            <input
              id="zip"
              className="field-input"
              placeholder="e.g. 90025"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={5}
              value={form.zip}
              onChange={handleZipChange}
              aria-invalid={zipInvalid ? 'true' : undefined}
              aria-describedby={zipInvalid || zipChecking ? 'zip-message' : undefined}
            />
            {zipInvalid && (
              <p id="zip-message" className="field-error" role="alert">
                Enter a valid 5-digit ZIP code.
              </p>
            )}
            {zipChecking && (
              <p id="zip-message" className="field-helper">
                Checking…
              </p>
            )}
          </div>
          <div>
            <label className="field-label" htmlFor="city">
              City
            </label>
            <input
              id="city"
              className="field-input"
              autoComplete="address-level2"
              value={form.city}
              onChange={updateField('city')}
              aria-describedby={cityFromZip ? 'city-message' : undefined}
            />
            {cityFromZip && (
              <p id="city-message" className="field-helper">
                Filled in from the ZIP code
              </p>
            )}
          </div>
          <div>
            <label className="field-label" htmlFor="state">
              State
            </label>
            <select
              id="state"
              className="field-input"
              autoComplete="address-level1"
              value={form.state}
              onChange={updateField('state')}
              aria-describedby={stateFromZip ? 'state-message' : undefined}
            >
              <option value="" disabled>
                Select state
              </option>
              {US_STATES.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
            {stateFromZip && (
              <p id="state-message" className="field-helper">
                Filled in from the ZIP code
              </p>
            )}
          </div>
        </div>

        <div className="soft-pull-grid soft-pull-grid--3">
          <div>
            <label className="field-label" htmlFor="vehicleType">
              Vehicle Type
            </label>
            <select
              id="vehicleType"
              className="field-input"
              value={form.vehicleType}
              onChange={updateField('vehicleType')}
            >
              <option value="" disabled>
                Select vehicle type
              </option>
              {VEHICLE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="vehiclePrice">
              Vehicle Price <span className="field-label-optional">(optional)</span>
            </label>
            <input
              id="vehiclePrice"
              type="number"
              min="0"
              step="1"
              className="field-input"
              placeholder="e.g. 32000"
              value={form.vehiclePrice}
              onChange={updateField('vehiclePrice')}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="downPayment">
              Down Payment <span className="field-label-optional">(optional)</span>
            </label>
            <input
              id="downPayment"
              type="number"
              min="0"
              step="1"
              className="field-input"
              placeholder="e.g. 5000"
              value={form.downPayment}
              onChange={updateField('downPayment')}
            />
          </div>
        </div>

        <div className="soft-pull-grid soft-pull-grid--3">
          <div>
            <label className="field-label" htmlFor="bureau">
              Credit Bureau
            </label>
            <select id="bureau" className="field-input" value={form.bureau} onChange={updateField('bureau')}>
              {CREDIT_BUREAUS.map((bureau) => (
                <option key={bureau.value} value={bureau.value}>
                  {bureau.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <h2 className="soft-pull-review-title">Review &amp; Continue</h2>
        <p className="soft-pull-consent-intro">
          Before we search for your best rate, please review and agree to the following:
        </p>
        <ul className="soft-pull-consent-points">
          <li>This is a soft credit inquiry to check pre-qualification — it will not affect your credit score.</li>
          <li>
            I agree to the Privacy Policy and Terms &amp; Conditions, and I may be contacted by{' '}
            {user?.dealership_name ?? 'this dealership'}.
          </li>
          <li>I understand I might not pre-qualify depending on the pre-qualification criteria.</li>
        </ul>

        <label className="checkbox-label soft-pull-consent">
          <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
          {/* Same authorization as the customer site (atoloan-ui), naming the dealership instead of Atoloans. */}
          I authorize {user?.dealership_name || 'this dealership'} to obtain my credit report from a consumer
          reporting agency through a soft inquiry, which does not affect my credit score, to check whether I
          prequalify for an auto loan.
        </label>

        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}

        <div className="soft-pull-submit-row">
          <button type="submit" className="btn btn-primary" disabled={!canSubmit || status === 'loading'}>
            <Icon name="search" />
            {status === 'loading' ? 'Running Inquiry…' : 'Run Soft Pull Inquiry'}
          </button>
        </div>
      </form>

      <div className="card soft-pull-results">
        {status === 'done' && prequal ? (
          <div>
            <div className="soft-pull-result-grid">
              {resultFacts(prequal, result?.best_bank).map((fact) => (
                <div key={fact.label}>
                  <p className="soft-pull-result-label">{fact.label}</p>
                  <p className="soft-pull-result-value">{fact.value}</p>
                  {fact.note && <p className="soft-pull-result-subnote">{fact.note}</p>}
                </div>
              ))}
            </div>

            {prequal.score == null && (
              <p className="soft-pull-result-note">
                {prequal.result_description || 'No credit file was found for this applicant.'}
              </p>
            )}

            {hasReport && (
              <div className="soft-pull-report-row">
                <button type="button" className="btn btn-secondary" onClick={() => setReportOpen(true)}>
                  <Icon name="file" />
                  View Credit Report
                </button>
              </div>
            )}

            {matchedBanks.length > 0 ? (
              <div className="soft-pull-bank-match">
                <p className="soft-pull-result-label">
                  Matched Lenders <span className="soft-pull-count">({matchedBanks.length})</span>
                </p>
                <ul className="soft-pull-bank-list">
                  {matchedBanks.map((bank) => (
                    <li key={bank.bank_id} className="soft-pull-bank-row">
                      <div>
                        <p className="soft-pull-bank-name">{bank.bank_name}</p>
                        <p className="soft-pull-result-note">
                          {bank.program_name}
                          {bank.term_in_months ? ` · ${bank.term_in_months} mo` : ''}
                        </p>
                      </div>
                      <p className="soft-pull-bank-rate">{bank.interest_rate}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              prequal.score != null && (
                <p className="soft-pull-result-note">No lender match. {noMatchReason}</p>
              )
            )}
          </div>
        ) : (
          <div className="empty-state">
            <span className="empty-state-icon">
              <Icon name="file" />
            </span>
            <h3>No Inquiry Data Found</h3>
            <p>Results will appear here after running a soft pull. Check consent and ensure the inputs are correct.</p>
          </div>
        )}
      </div>

      {reportOpen && (
        <CreditReportModal
          applicationId={result?.application_id}
          applicantName={`${form.firstName} ${form.lastName}`.trim()}
          initialLink={result?.credit_report}
          onClose={() => setReportOpen(false)}
        />
      )}
    </div>
  )
}

export default SoftPull
