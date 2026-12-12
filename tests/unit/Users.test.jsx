import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../../src/App'
import { AuthProvider } from '../../src/context/AuthContext'
import { getCurrentUser } from '../../src/api/auth'
import { getMyApplications, getMyApplicationsSummary } from '../../src/api/applications'
import { createUser, listUsers, resetUserPassword, updateUser } from '../../src/api/users'
import { ApiError } from '../../src/api/client'
import { friendlyError, NOT_ALLOWED } from '../../src/utils/format'

vi.mock('../../src/api/auth', () => ({
  getCurrentUser: vi.fn(),
  logout: vi.fn(),
  changePassword: vi.fn(),
}))

vi.mock('../../src/api/applications', () => ({
  getMyApplications: vi.fn(),
  getMyApplicationsSummary: vi.fn(),
}))

vi.mock('../../src/api/users', () => ({
  listUsers: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  resetUserPassword: vi.fn(),
  resetUserPasskeys: vi.fn(),
}))

const BASE = {
  user_id: 'USR-000001',
  dealer_id: 'DLR-000004',
  email: 'owner@westsideauto.com',
  name: 'Andrew Miller',
  dealership_name: 'Westside Auto Group',
  is_admin: false,
  must_change_password: false,
}
const OWNER = { ...BASE, role: 'owner' }
const MANAGER = { ...BASE, user_id: 'USR-000002', role: 'manager' }
const STAFF = { ...BASE, user_id: 'USR-000003', role: 'staff' }

const MEMBERS = [
  { user_id: 'USR-000001', email: 'owner@westsideauto.com', name: 'Andrew Miller', role: 'owner', active: true, must_change_password: false, last_login_at: '2026-12-01T10:00:00Z' },
  { user_id: 'USR-000005', email: 'sam@westsideauto.com', name: 'Sam Lee', role: 'staff', active: true, must_change_password: false, last_login_at: null },
]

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
  vi.mocked(getMyApplications).mockResolvedValue({ applications: [], total: 0 })
  vi.mocked(getMyApplicationsSummary).mockResolvedValue({ total: 0, matched: 0, unmatched: 0, last_7_days: 0 })
  vi.mocked(listUsers).mockResolvedValue(MEMBERS)
})

function navLabels() {
  const nav = screen.getByRole('navigation')
  return within(nav)
    .getAllByRole('link')
    .map((link) => link.textContent.trim())
}

describe('role-aware navigation', () => {
  it('owners see everything, including Billing and Users', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(OWNER)
    renderApp('/dashboard')
    await screen.findByText('Hello, Andrew')
    expect(navLabels()).toEqual(
      expect.arrayContaining(['Dashboard', 'Soft Pull', 'Bank Network', 'Applications', 'Billing', 'QR Code', 'Users'])
    )
  })

  it('managers lose Billing and Users', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(MANAGER)
    renderApp('/dashboard')
    await screen.findByText('Hello, Andrew')
    const labels = navLabels()
    expect(labels).toEqual(expect.arrayContaining(['Bank Network', 'QR Code', 'Soft Pull']))
    expect(labels).not.toContain('Billing')
    expect(labels).not.toContain('Users')
  })

  it('staff see only the dashboard, soft pulls and applications', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(STAFF)
    renderApp('/dashboard')
    await screen.findByText('Hello, Andrew')
    const labels = navLabels().filter((l) => l !== 'View customer site')
    expect(labels).toEqual(['Dashboard', 'Soft Pull', 'Applications'])
  })

  it('a missing role gets the least access', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ ...BASE })
    renderApp('/dashboard')
    await screen.findByText('Hello, Andrew')
    expect(navLabels()).not.toContain('Bank Network')
  })

  it('shows the role beside the dealership in the header', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(MANAGER)
    renderApp('/dashboard')
    expect(await screen.findByText('Westside Auto Group · Manager')).toBeInTheDocument()
  })

  it.each([
    [STAFF, '/bank-network'],
    [STAFF, '/qr-code'],
    [STAFF, '/billing'],
    [MANAGER, '/billing'],
    [MANAGER, '/billing/checkout'],
    [MANAGER, '/users'],
  ])('sends a %s away from %s to the dashboard', async (who, path) => {
    vi.mocked(getCurrentUser).mockResolvedValue(who)
    renderApp(path)
    expect(await screen.findByText('Hello, Andrew')).toBeInTheDocument()
    expect(listUsers).not.toHaveBeenCalled()
  })
})

describe('Users page (owners)', () => {
  it('lists the dealership users and marks the owner themselves', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(OWNER)
    renderApp('/users')
    const table = await screen.findByRole('table')
    expect(within(table).getByText('Sam Lee')).toBeInTheDocument()
    expect(within(table).getByText('(you)')).toBeInTheDocument()
    expect(within(table).getByText('Never signed in')).toBeInTheDocument()
    // the owner can't demote or deactivate themselves from here
    expect(screen.queryByLabelText('Role for Andrew Miller')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Deactivate Andrew Miller' })).toBeDisabled()
  })

  it('adds a user and shows the one-time password once', async () => {
    const user = userEvent.setup()
    vi.mocked(getCurrentUser).mockResolvedValue(OWNER)
    vi.mocked(createUser).mockResolvedValue({
      user_id: 'USR-000009', email: 'kim@westsideauto.com', name: 'Kim Park', role: 'manager', active: true,
      must_change_password: true, last_login_at: null, temporary_password: 'Tmp-Secret-123',
    })
    renderApp('/users')

    await user.click(await screen.findByRole('button', { name: /Add User/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Add User' })
    await user.type(within(dialog).getByLabelText('Name'), 'Kim Park')
    await user.type(within(dialog).getByLabelText('Email'), 'kim@westsideauto.com')
    await user.selectOptions(within(dialog).getByLabelText('Role'), 'manager')
    await user.click(within(dialog).getByRole('button', { name: 'Add User' }))

    expect(createUser).toHaveBeenCalledWith({ email: 'kim@westsideauto.com', name: 'Kim Park', role: 'manager' })
    const shown = await screen.findByRole('dialog', { name: 'User Added' })
    expect(within(shown).getByText('Tmp-Secret-123')).toBeInTheDocument()
    expect(within(shown).getByText(/set their own password at first sign-in/)).toBeInTheDocument()
    await user.click(within(shown).getByRole('button', { name: 'Done' }))

    // gone for good: not in the table, not on screen
    expect(screen.queryByText('Tmp-Secret-123')).not.toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Kim Park')).toBeInTheDocument()
  })

  it('changes a role', async () => {
    const user = userEvent.setup()
    vi.mocked(getCurrentUser).mockResolvedValue(OWNER)
    vi.mocked(updateUser).mockResolvedValue({ ...MEMBERS[1], role: 'manager' })
    renderApp('/users')

    await user.selectOptions(await screen.findByLabelText('Role for Sam Lee'), 'manager')
    expect(updateUser).toHaveBeenCalledWith('USR-000005', { role: 'manager' })
    expect(await screen.findByLabelText('Role for Sam Lee')).toHaveValue('manager')
  })

  it('explains when a change would leave no active owner (409)', async () => {
    const user = userEvent.setup()
    vi.mocked(getCurrentUser).mockResolvedValue(OWNER)
    vi.mocked(listUsers).mockResolvedValue([MEMBERS[0], { ...MEMBERS[1], role: 'owner' }])
    vi.mocked(updateUser).mockRejectedValue(new ApiError('A dealership needs at least one active owner', 409))
    renderApp('/users')

    await user.selectOptions(await screen.findByLabelText('Role for Sam Lee'), 'staff')
    expect(await screen.findByRole('alert')).toHaveTextContent('at least one active owner')
    expect(screen.getByLabelText('Role for Sam Lee')).toHaveValue('owner')
  })

  it('shows the 409 inside the deactivate dialog', async () => {
    const user = userEvent.setup()
    vi.mocked(getCurrentUser).mockResolvedValue(OWNER)
    vi.mocked(updateUser).mockRejectedValue(new ApiError('A dealership needs at least one active owner', 409))
    renderApp('/users')

    await user.click(await screen.findByRole('button', { name: 'Deactivate Sam Lee' }))
    const dialog = await screen.findByRole('dialog', { name: 'Deactivate User' })
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('at least one active owner')
  })

  it('resets a password after confirming, showing the new one once', async () => {
    const user = userEvent.setup()
    vi.mocked(getCurrentUser).mockResolvedValue(OWNER)
    vi.mocked(resetUserPassword).mockResolvedValue({ temporary_password: 'New-Temp-456' })
    renderApp('/users')

    await user.click(await screen.findByRole('button', { name: 'Reset password for Sam Lee' }))
    const confirm = await screen.findByRole('dialog', { name: 'Reset Password' })
    expect(resetUserPassword).not.toHaveBeenCalled()
    await user.click(within(confirm).getByRole('button', { name: 'Reset Password' }))

    expect(resetUserPassword).toHaveBeenCalledWith('USR-000005')
    const shown = await screen.findByRole('dialog', { name: 'Password Reset' })
    expect(within(shown).getByText('New-Temp-456')).toBeInTheDocument()
  })

  it('a 403 says "not allowed" and keeps the dealer signed in', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(OWNER)
    vi.mocked(listUsers).mockRejectedValue(new ApiError('not allowed', 403))
    renderApp('/users')
    expect(await screen.findByText(/don't have access to this/)).toBeInTheDocument()
    // still signed in: the header and navigation stay
    expect(screen.getByText('Westside Auto Group · Owner')).toBeInTheDocument()
    expect(screen.getByRole('navigation')).toBeInTheDocument()
  })
})

describe('friendlyError', () => {
  it('turns any 403 into the not-allowed message', () => {
    expect(friendlyError(new ApiError('not allowed', 403))).toBe(NOT_ALLOWED)
    expect(friendlyError(new ApiError('Dealer not found', 404))).toBe('Dealer not found')
  })
})
