// Values are what atoloans-bank-finder's /findback accepts as `bureau`
// (700Credit's BUREAU codes). TransUnion is its default.
export const CREDIT_BUREAUS = [
  { value: 'TU', label: 'TransUnion' },
  { value: 'XPN', label: 'Experian' },
  { value: 'EFX', label: 'Equifax' },
]

export const DEFAULT_BUREAU = 'TU'

// "TransUnion" for "TU"; an unknown code is shown as-is, nothing for none
export function bureauLabel(code) {
  if (!code) return null
  return CREDIT_BUREAUS.find((bureau) => bureau.value === code)?.label ?? code
}
