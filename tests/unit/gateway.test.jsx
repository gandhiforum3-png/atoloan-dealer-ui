import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../../src/App'
import { AuthProvider } from '../../src/context/AuthContext'
import { browser, gatewaySignInUrl, gatewaySignOutUrl } from '../../src/api/gateway'

// Dealers sign in at auth.<domain> through the gateway on dealer-api.<domain>;
// this site never sees a password.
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
// routes: path -> [status, body]; /auth/me answers per `user`
function stubApi(user, routes = {}) {
  fetchMock = vi.fn((url) => {
    const path = String(url).replace(/^https?:\/\/[^/]+/u, '').split('?')[0]
    if (path === '/auth/me') return user ? json(200, user) : json(401, { detail: 'not authenticated' })
    const [status, body] = routes[path] || [200, []]
    return json(status, body)
  })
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

  it('the login page offers a button to the sign-in pages, never a password form', async () => {
    stubApi(null)
    const user = userEvent.setup()
    renderApp('/dashboard')

    const button = await screen.findByRole('button', { name: 'Sign In to Dashboard' })
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument()
    expect(assign).not.toHaveBeenCalled() // never automatic: a broken cookie would loop
    await user.click(button)
    expect(assign).toHaveBeenCalledWith(gatewaySignInUrl())
  })

  it('a signed-in dealer goes straight to the dashboard', async () => {
    stubApi(MOCK_USER)
    renderApp('/login')
    expect(await screen.findByText('Hello, Andrew')).toBeInTheDocument()
    expect(assign).not.toHaveBeenCalled()
  })

  it('signs out through the gateway, without calling the API', async () => {
    stubApi(MOCK_USER)
    const user = userEvent.setup()
    renderApp('/dashboard')

    await user.click(await screen.findByRole('button', { name: /sign out|log out/i }))
    expect(assign).toHaveBeenCalledWith(gatewaySignOutUrl())
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/auth/logout'))).toBe(false)
  })

  it('a 401 during the session signs the dealer out', async () => {
    stubApi(MOCK_USER, { '/applications': [401, { detail: 'invalid or expired session' }], '/applications/summary': [401, { detail: 'invalid or expired session' }] })
    renderApp('/applications')
    expect(await screen.findByText('Welcome Back')).toBeInTheDocument()
  })

  it('after setting a new password, signs in again with it', async () => {
    stubApi({ ...MOCK_USER, must_change_password: true }, { '/auth/change-password': [200, MOCK_USER] })
    const user = userEvent.setup()
    renderApp('/dashboard')

    await user.type(await screen.findByLabelText('Temporary Password'), 'temporary-password')
    await user.type(screen.getByLabelText('New Password (12+ characters)'), 'a-new-long-password')
    await user.type(screen.getByLabelText('Confirm New Password'), 'a-new-long-password')
    await user.click(screen.getByRole('button', { name: 'Save Password' }))
    expect(assign).toHaveBeenCalledWith(gatewaySignOutUrl())
  })

  it('a wrong temporary password is an error on the form, not a sign-out', async () => {
    stubApi({ ...MOCK_USER, must_change_password: true }, {
      '/auth/change-password': [401, { detail: 'current password is incorrect' }],
    })
    const user = userEvent.setup()
    renderApp('/dashboard')

    await user.type(await screen.findByLabelText('Temporary Password'), 'wrong-password')
    await user.type(screen.getByLabelText('New Password (12+ characters)'), 'a-new-long-password')
    await user.type(screen.getByLabelText('Confirm New Password'), 'a-new-long-password')
    await user.click(screen.getByRole('button', { name: 'Save Password' }))
    expect(await screen.findByText('current password is incorrect')).toBeInTheDocument()
    expect(assign).not.toHaveBeenCalled()
  })
})
