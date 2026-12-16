import { apiFetch } from './client'

// → { applications: [...], total }
export function getMyApplications({ limit = 50, offset = 0 } = {}) {
  return apiFetch(`/applications?limit=${limit}&offset=${offset}`)
}

// → { total, matched, unmatched, last_7_days } over all of the dealer's applications
export function getMyApplicationsSummary() {
  return apiFetch('/applications/summary')
}

// → { url, expires_at }: a short-lived signed link to 700Credit's credit report iframe.
// Never store it; ask for a fresh one each time the report is opened.
export function getCreditReportLink(applicationId) {
  return apiFetch(`/applications/${encodeURIComponent(applicationId)}/credit-report`)
}
