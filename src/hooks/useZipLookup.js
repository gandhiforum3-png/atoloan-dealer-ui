import { useCallback, useRef, useState } from 'react'
import { validateZip } from '../api/zip'

// Looks up a 5-digit ZIP so a form can fill in city and state.
//   status: 'idle' | 'checking' | 'invalid' (unknown ZIP) | 'found'
//   lookUp(zip) resolves to { city, state } when found, { invalid: true } when the ZIP is
//   unknown, or null when the check failed (status goes back to 'idle' so the person can
//   type city/state themselves) or a newer lookUp() started — only the newest result applies.
//   reset() forgets any lookup in flight, e.g. while the ZIP is still being typed.
export default function useZipLookup() {
  const [status, setStatus] = useState('idle')
  const latest = useRef(0)

  const lookUp = useCallback(async (zip) => {
    const request = ++latest.current
    setStatus('checking')
    try {
      const data = await validateZip(zip)
      if (request !== latest.current) return null
      if (!data?.valid) {
        setStatus('invalid')
        return { invalid: true }
      }
      setStatus('found')
      return { city: data.city || '', state: data.state || '' }
    } catch {
      if (request === latest.current) setStatus('idle')
      return null
    }
  }, [])

  const reset = useCallback(() => {
    latest.current += 1
    setStatus('idle')
  }, [])

  return { status, lookUp, reset }
}
