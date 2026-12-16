import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { browser, gatewaySignInUrl } from '../../api/gateway'
import BrandMark from '../../components/BrandMark'
import { useAuth } from '../../context/useAuth'
import '../../pages/Login.css'

function StaffLogin() {
  const navigate = useNavigate()
  const { status } = useAuth()

  useEffect(() => {
    if (status === 'authenticated') navigate('/lenders', { replace: true })
  }, [status, navigate])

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
            <p className="login-form-subtitle">With your email and password, then your passkey.</p>
            {/* A button, never an automatic redirect: if the session cookie ever failed to
                stick, an automatic one would loop between here and the sign-in pages */}
            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={status === 'loading'}
              onClick={() => browser.assign(gatewaySignInUrl('/lenders'))}
            >
              Sign in
            </button>
            <p className="login-help">Forgot your password or lost your passkey? Ask another staff member to reset your sign-in.</p>
          </div>
        </section>
      </div>
    </div>
  )
}

export default StaffLogin
