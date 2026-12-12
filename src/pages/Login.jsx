import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import BrandMark from '../components/BrandMark'
import { useAuth } from '../context/useAuth'
import { browser, gatewaySignInUrl } from '../api/gateway'
import './Login.css'

function Login() {
  const navigate = useNavigate()
  const { status } = useAuth()

  useEffect(() => {
    if (status === 'authenticated') {
      navigate('/dashboard', { replace: true })
    }
  }, [status, navigate])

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
            <p className="login-form-subtitle">Enter your dealership credentials to access your hub</p>

            {/* A button, never an automatic redirect: if the session cookie ever failed to
                stick, an automatic one would loop between here and the sign-in pages */}
            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={status === 'loading'}
              onClick={() => browser.assign(gatewaySignInUrl())}
            >
              Sign In to Dashboard
            </button>

            {/* The reset (an emailed code) is on the sign-in page at auth.<domain>, not here */}
            <p className="login-help">Forgot your password? Use &lsquo;Forgot password?&rsquo; on the sign-in page.</p>
          </div>
        </section>
      </div>
    </div>
  )
}

export default Login
