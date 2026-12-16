import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import BrandMark from '../components/BrandMark'
import { useAuth } from '../context/useAuth'
import { SIGNED_OUT, clearSignInStarted, signInRecentlyStarted, startSignIn } from '../api/gateway'
import './Login.css'

// /login goes straight to the sign-in form at auth.<domain> (the password never comes to
// this site), once: see signInRecentlyStarted.
function Login() {
  const navigate = useNavigate()
  const { status } = useAuth()
  const [params] = useSearchParams()
  // Decided once, on arrival: just signed out, or a sign-in just started from here?
  const [signedOut] = useState(() => params.has(SIGNED_OUT))
  const [stayed] = useState(() => signedOut || signInRecentlyStarted())

  useEffect(() => {
    if (status === 'authenticated') {
      clearSignInStarted()
      navigate('/dashboard', { replace: true })
    } else if (status === 'anonymous' && !stayed) {
      startSignIn('/dashboard')
    }
  }, [status, navigate, stayed])

  return (
    <div className="login-page">
      <div className="login-panel">
        <section className="login-hero">
          <BrandMark variant="login" />

          <div className="login-hero-copy">
            <h1>Accelerate Your Financing Workflow</h1>
            <p>
              Run instant soft credit pulls, secure instant approvals, and coordinate with bank
              networks from one central portal designed for high-performance dealerships.
            </p>
          </div>
        </section>

        <section className="login-form-section">
          <div className="login-form-wrap">
            <h2>Welcome Back</h2>
            {stayed && status === 'anonymous' ? (
              <>
                <p className="login-form-subtitle" role="status">
                  {signedOut ? 'You\u2019re signed out.' : 'You\u2019re not signed in yet.'}
                </p>
                <button type="button" className="btn btn-primary btn-block" onClick={() => startSignIn('/dashboard')}>
                  Sign In to Dashboard
                </button>
                {/* The reset (an emailed link) is on the sign-in page at auth.<domain>, not here */}
                <p className="login-help">Forgot your password? Use &lsquo;Forgot password?&rsquo; on the sign-in page.</p>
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

export default Login
