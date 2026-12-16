import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BrandMark from '../components/BrandMark'
import { useAuth } from '../context/useAuth'
import { browser, gatewaySignInUrl } from '../api/gateway'
import './Login.css'

// /login goes straight to the sign-in form at auth.<domain> (the password never comes
// to this site). Once only: back here signed out within RETRY_MS of that (Back from the
// sign-in form, or a session cookie that didn't stick) and this page stays, with a
// button, instead of bouncing again or looping.
const STARTED_KEY = 'atoloans.signInStarted'
export const RETRY_MS = 2 * 60 * 1000

function recentlyStarted() {
  const at = Number(window.sessionStorage.getItem(STARTED_KEY) || 0)
  return at > 0 && Date.now() - at < RETRY_MS
}

function startSignIn() {
  window.sessionStorage.setItem(STARTED_KEY, String(Date.now()))
  browser.assign(gatewaySignInUrl())
}

function Login() {
  const navigate = useNavigate()
  const { status } = useAuth()
  // Decided once, on arrival: was a sign-in just started from here?
  const [stayed] = useState(recentlyStarted)

  useEffect(() => {
    if (status === 'authenticated') {
      window.sessionStorage.removeItem(STARTED_KEY)
      navigate('/dashboard', { replace: true })
    } else if (status === 'anonymous' && !stayed) {
      startSignIn()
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
                <p className="login-form-subtitle">You&apos;re not signed in yet.</p>
                <button type="button" className="btn btn-primary btn-block" onClick={startSignIn}>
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
