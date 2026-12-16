import { useCallback, useEffect, useState } from 'react'
import { getCreditReportLink } from '../api/applications'
import { ApiError } from '../api/client'
import Modal from './Modal'
import './CreditReportModal.css'

// A link is only used while it has at least this long left, so it can't expire mid-load
const MIN_LIFETIME_MS = 30_000

function isUsable(link) {
  if (!link?.url?.startsWith('https://')) return false
  const expires = Date.parse(link.expires_at)
  return Number.isFinite(expires) && expires - Date.now() > MIN_LIFETIME_MS
}

// 700Credit's credit report, in its own iframe. The signed link it loads is
// short-lived, so it's never stored: one comes with the soft-pull result
// (`initialLink`), and otherwise a fresh one is asked for by application id.
function CreditReportModal({ applicationId, applicantName, initialLink, onClose }) {
  // Decided once, on open: initialLink only seeds the first render
  const [start] = useState(() => {
    if (isUsable(initialLink)) return { link: initialLink, fetch: false, error: null }
    if (applicationId) return { link: null, fetch: true, error: null }
    return { link: null, fetch: false, error: 'This report link has expired. Open the report again from Applications.' }
  })
  const [link, setLink] = useState(start.link)
  const [error, setError] = useState(start.error)
  const [loading, setLoading] = useState(start.fetch)

  const load = useCallback(
    () =>
      getCreditReportLink(applicationId)
        .then((fresh) => {
          if (!fresh?.url?.startsWith('https://')) throw new Error('bad link')
          setLink(fresh)
          setError(null)
        })
        .catch((err) => {
          setLink(null)
          setError(err instanceof ApiError ? err.message : 'Unable to load the credit report. Try again.')
        })
        .finally(() => setLoading(false)),
    [applicationId]
  )

  const fetchLink = () => {
    setLoading(true)
    setError(null)
    load()
  }

  useEffect(() => {
    if (start.fetch) load()
  }, [start, load])

  const title = applicantName ? `Credit Report — ${applicantName}` : 'Credit Report'

  return (
    <Modal title={title} onClose={onClose} size="wide">
      {link ? (
        <>
          <iframe
            key={link.url}
            className="credit-report-frame"
            title="700Credit credit report"
            src={link.url}
            referrerPolicy="no-referrer"
          />
          <div className="credit-report-footer">
            <p className="credit-report-note">Provided by 700Credit. Confidential: for this application only.</p>
            {applicationId && (
              <button type="button" className="btn btn-secondary" onClick={fetchLink} disabled={loading}>
                {loading ? 'Reloading…' : 'Reload'}
              </button>
            )}
          </div>
        </>
      ) : loading ? (
        <p className="credit-report-status" role="status">
          Loading credit report…
        </p>
      ) : (
        <div className="credit-report-status" role="alert">
          <p>{error}</p>
          {applicationId && (
            <button type="button" className="btn btn-secondary" onClick={fetchLink}>
              Try again
            </button>
          )}
        </div>
      )}
    </Modal>
  )
}

export default CreditReportModal
