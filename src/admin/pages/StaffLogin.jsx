import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { SIGNED_OUT, clearSignInStarted, signInRecentlyStarted, startSignIn } from '../../api/gateway'
import BrandMark from '../../components/BrandMark'
import { useAuth } from '../../context/useAuth'
import '../../pages/Login.css'

// /login goes straight to the sign-in form at auth.<domain>, once: see signInRecentlyStarted.
function StaffLogin() {
  const navigate = useNavigate()
  const { status } = useAuth()
  const [params] = useSearchParams()
  // Decided once, on arrival: just signed out, or a sign-in just started from here?
  const [signedOut] = useState(() => params.has(SIGNED_OUT))
  const [stayed] = useState(() => signedOut || signInRecentlyStarted())

  useEffect(() => {
    if (status === 'authenticated') {
      clearSignInStarted()
      navigate('/lenders', { replace: true })
    } else if (status === 'anonymous' && !stayed) {
      startSignIn('/lenders')
    }
  }, [status, navigate, stayed])

  return (
    <div className="login-page">
      <div className="login-panel">
        <section className="login-hero">
          <BrandMark variant="login" />
          <div className="login-hero-copy">
            <h1>Atoloan Staff</h1>
            <p>Approve lenders, manage dealerships and help customers.</p>
          </div>
        </section>

        <section className="login-form-section">
          <div className="login-form-wrap">
            <h2>Sign in</h2>
            {stayed && status === 'anonymous' ? (
              <>
                <p className="login-form-subtitle" role="status">
                  {signedOut ? 'You\u2019re signed out.' : 'With your email and password, then your passkey.'}
                </p>
                <button type="button" className="btn btn-primary btn-block" onClick={() => startSignIn('/lenders')}>
                  Sign in
                </button>
                <p className="login-help">Forgot your password or lost your passkey? Ask another staff member to reset your sign-in.</p>
              </>
            ) : (
              <p className="login-form-subtitle" role="status">Taking you to sign in…</p>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

export default StaffLogin
