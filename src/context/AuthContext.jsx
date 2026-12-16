import { useCallback, useEffect, useState } from 'react'
import { changePassword as changePasswordRequest, getCurrentUser, logout as logoutRequest } from '../api/auth'
import { setUnauthorizedHandler } from '../api/client'
import { AuthContext } from './auth-context'

// `loadUser`: GET /auth/me on Dealer Hub, GET /admin/me on the staff site
export function AuthProvider({ children, loadUser = getCurrentUser }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading') // loading | authenticated | anonymous

  useEffect(() => {
    let cancelled = false

    // Any 401 later on: the gateway session ended (expired, signed out elsewhere, password
    // changed, account deactivated). RequireAuth then sends the dealer to /login.
    setUnauthorizedHandler(() => {
      setUser(null)
      setStatus('anonymous')
    })

    loadUser()
      .then((data) => {
        if (cancelled) return
        setUser(data)
        setStatus('authenticated')
      })
      .catch(() => {
        if (cancelled) return
        setStatus('anonymous')
      })

    return () => {
      cancelled = true
      setUnauthorizedHandler(null)
    }
  }, [loadUser])

  // A new password ends every sign-in, this browser's too: sign in again with it
  const changePassword = useCallback(async (currentPassword, newPassword) => {
    const data = await changePasswordRequest(currentPassword, newPassword)
    await logoutRequest()
    return data
  }, [])

  // The browser is leaving for the gateway's sign-out, which comes back to /login. Nothing
  // changes here meanwhile: going "anonymous" would route to /login, whose sign-in would
  // replace the sign-out navigation and sign this browser straight back in.
  const logout = useCallback(() => logoutRequest(), [])

  return <AuthContext.Provider value={{ user, status, changePassword, logout }}>{children}</AuthContext.Provider>
}
