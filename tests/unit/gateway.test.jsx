import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../../src/App'
import { AuthProvider } from '../../src/context/AuthContext'
import { browser, gatewaySignInUrl, gatewaySignOutUrl } from '../../src/api/gateway'

// Gateway mode (VITE_AUTH_MODE=gateway): dealers sign in at auth.<domain> through the
// gateway on dealer-api.<domain>; this site never sees a password.
const API = 'https://dealer-api.example.com'
const here = () => window.location.origin

const MOCK_USER = {
  dealer_id: 'DLR-000004',
  email: 'manager@westsideauto.com',
  name: 'Andrew Miller',
  dealership_name: 'Westside Auto Group',
}

function json(status, body) {
  return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) })
}

let assign
let fetchMock
function stubSession(user) {
  fetchMock = vi.fn((url) =>
    String(url).endsWith('/auth/me') && user ? json(200, user) : json(401, { detail: 'Not authenticated' })
  )
  vi.stubGlobal('fetch', fetchMock)
}

function renderApp(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.stubEnv('VITE_AUTH_MODE', 'gateway')
  vi.stubEnv('VITE_API_URL', API)
  assign = vi.spyOn(browser, 'assign').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('dealer sign-in through the gateway', () => {
  it('builds sign-in and sign-out URLs on the API host that come back to this site', () => {
    expect(gatewaySignInUrl()).toBe(`${API}/oauth2/start?rd=${encodeURIComponent(`${here()}/dashboard`)}`)
    expect(gatewaySignOutUrl()).toBe(`${API}/oauth2/sign_out?rd=${encodeURIComponent(`${here()}/login`)}`)
  })

  it('the login page offers a button to the sign-in pages, not a password form', async () => {
    stubSession(null)
    const user = userEvent.setup()
    renderApp('/dashboard')

    const button = await screen.findByRole('button', { name: 'Sign In to Dashboard' })
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument()
    expect(assign).not.toHaveBeenCalled() // never automatic: a broken cookie would loop
    await user.click(button)
    expect(assign).toHaveBeenCalledWith(gatewaySignInUrl())
  })

  it('a signed-in dealer goes straight to the dashboard', async () => {
    stubSession(MOCK_USER)
    renderApp('/login')
    expect(await screen.findByText('Hello, Andrew')).toBeInTheDocument()
    expect(assign).not.toHaveBeenCalled()
  })

  it('signs out through the gateway, without calling /auth/logout', async () => {
    stubSession(MOCK_USER)
    const user = userEvent.setup()
    renderApp('/dashboard')

    await user.click(await screen.findByRole('button', { name: /sign out|log out/i }))
    expect(assign).toHaveBeenCalledWith(gatewaySignOutUrl())
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/auth/logout'))).toBe(false)
  })
})
