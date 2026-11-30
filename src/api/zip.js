import { apiFetch } from './client'

// { zipcode, valid: boolean, city: string | null, state: string | null } — state is the 2-letter code
export function validateZip(zipcode) {
  return apiFetch('/validate-zipcode', {
    method: 'POST',
    body: JSON.stringify({ zipcode }),
  })
}
