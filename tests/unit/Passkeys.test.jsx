import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../../src/App'
import AdminApp from '../../src/admin/AdminApp'
import { getCurrentStaff } from '../../src/api/staff'
import { AuthProvider } from '../../src/context/AuthContext'
import { getCurrentUser } from '../../src/api/auth'
import { getMyApplications, getMyApplicationsSummary } from '../../src/api/applications'
import { listUsers, resetUserPasskeys } from '../../src/api/users'
import { listDealers, resetOwnerPasskeys } from '../../src/api/dealers'
import { listLenders } from '../../src/api/admin'
import { ApiError } from '../../src/api/client'
import { passkeyStatus } from '../../src/utils/passkeys'
import { formatDate } from '../../src/utils/format'

vi.mock('../../src/api/auth', () => ({ getCurrentUser: vi.fn(), logout: vi.fn(), changePassword: vi.fn() }))
vi.mock('../../src/api/applications', () => ({ getMyApplications: vi.fn(), getMyApplicationsSummary: vi.fn() }))
vi.mock('../../src/api/staff', () => ({
  getCurrentStaff: vi.fn(), listStaff: vi.fn(), inviteStaff: vi.fn(), updateStaff: vi.fn(), resetStaffPasskey: vi.fn(),
}))
vi.mock('../../src/api/admin', () => ({ listLenders: vi.fn() }))
vi.mock('../../src/api/users', () => ({
  listUsers: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  resetUserPassword: vi.fn(),
  resetUserPasskeys: vi.fn(),
}))
vi.mock('../../src/api/dealers', () => ({
  listDealers: vi.fn(),
  createDealer: vi.fn(),
  updateDealer: vi.fn(),
  resetDealerPassword: vi.fn(),
  resetOwnerPasskeys: vi.fn(),
}))

const FUTURE = '2099-01-15T00:00:00Z'
const PAST = '2020-01-15T00:00:00Z'

const OWNER = {
  user_id: 'USR-000001',
  dealer_id: 'DLR-000004',
  email: 'owner@westsideauto.com',
  name: 'Andrew Miller',
  dealership_name: 'Westside Auto Group',
  role: 'owner',
  must_change_password: false,
}
const member = (id, name, passkeys, deadline) => ({
  user_id: id,
  email: `${name.toLowerCase()}@westsideauto.com`,
  name,
  role: 'staff',
  active: true,
  must_change_password: false,
  last_login_at: null,
  passkeys,
  passkey_deadline: deadline,
})
const MEMBERS = [
  member('USR-000001', 'Andrew', 2, null), // the signed-in owner
  member('USR-000005', 'Sam', 1, null),
  member('USR-000006', 'Kim', 0, FUTURE),
  member('USR-000007', 'Lee', 0, PAST),
  member('USR-000008', 'Pat', null, null),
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

// The staff site (VITE_SITE=admin): AdminApp, signed in through /admin/me
function renderStaffApp(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider loadUser={getCurrentStaff}>
        <AdminApp />
      </AuthProvider>
    </MemoryRouter>
  )
}

const row = (name) => screen.getByText(name).closest('tr')

beforeEach(() => {
  vi.mocked(getMyApplications).mockResolvedValue({ applications: [], total: 0 })
  vi.mocked(getMyApplicationsSummary).mockResolvedValue({ total: 0, matched: 0, unmatched: 0, last_7_days: 0 })
})

describe('passkeyStatus', () => {
  const now = new Date('2026-12-11T00:00:00Z')
  it.each([
    [2, null, 'Set up'],
    [1, PAST, 'Set up'],
    [0, '2026-12-20T00:00:00Z', `Not set up · due ${formatDate('2026-12-20T00:00:00Z')}`],
    [0, '2026-12-01T00:00:00Z', 'Overdue'],
    [0, null, 'Not set up'],
    [null, FUTURE, '—'],
    [undefined, null, '—'],
  ])('%s passkeys, deadline %s → %s', (count, deadline, label) => {
    expect(passkeyStatus(count, deadline, now).label).toBe(label)
  })
})

describe('Users page: passkeys', () => {
  beforeEach(() => {
    vi.mocked(getCurrentUser).mockResolvedValue(OWNER)
    vi.mocked(listUsers).mockResolvedValue(MEMBERS)
  })

  it('shows each user’s passkey status', async () => {
    renderApp('/users')
    await screen.findByText('Sam')
    expect(within(row('Sam')).getByText('Set up')).toBeInTheDocument()
    expect(within(row('Kim')).getByText(/^Not set up · due /)).toBeInTheDocument()
    expect(within(row('Lee')).getByText('Overdue')).toBeInTheDocument()
    expect(within(row('Pat')).getByText('—')).toBeInTheDocument()
  })

  it('offers a passkey reset only for others who have one', async () => {
    renderApp('/users')
    await screen.findByText('Sam')
    expect(screen.queryByRole('button', { name: 'Reset passkey for Andrew' })).not.toBeInTheDocument() // yourself
    expect(screen.getByRole('button', { name: 'Reset passkey for Sam' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reset passkey for Kim' })).not.toBeInTheDocument() // none yet
    expect(screen.queryByRole('button', { name: 'Reset passkey for Pat' })).not.toBeInTheDocument() // unknown
  })

  it('resets after confirming, and the row shows Not set up', async () => {
    vi.mocked(resetUserPasskeys).mockResolvedValue(null)
    const user = userEvent.setup()
    renderApp('/users')
    await user.click(await screen.findByRole('button', { name: 'Reset passkey for Sam' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/email them/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Reset Passkey' }))
    expect(resetUserPasskeys).toHaveBeenCalledWith('USR-000005')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(within(row('Sam')).getByText('Not set up')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reset passkey for Sam' })).not.toBeInTheDocument()
  })

  it('shows why a reset failed and keeps the status', async () => {
    vi.mocked(resetUserPasskeys).mockRejectedValue(new ApiError('passkey reset unavailable, try again shortly', 503))
    const user = userEvent.setup()
    renderApp('/users')
    await user.click(await screen.findByRole('button', { name: 'Reset passkey for Sam' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reset Passkey' }))
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('passkey reset unavailable')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    expect(within(row('Sam')).getByText('Set up')).toBeInTheDocument()
  })
})

describe('admin Dealers page: the owner’s passkey', () => {
  const dealer = (id, dealership_name, owner_passkeys, owner_passkey_deadline) => ({
    dealer_id: id,
    email: `owner@${id.toLowerCase()}.example`,
    name: `Owner of ${dealership_name}`,
    dealership_name,
    is_active: true,
    must_change_password: false,
    created_at: '2026-01-01T00:00:00Z',
    last_login_at: null,
    user_count: 1,
    owner_passkeys,
    owner_passkey_deadline,
  })

  beforeEach(() => {
    vi.mocked(getCurrentStaff).mockResolvedValue({ staff_id: 'STF-000001', email: 'ana@atoloans.com', name: 'Ana Staff' })
    vi.mocked(listLenders).mockResolvedValue([])
    vi.mocked(listDealers).mockResolvedValue([
      dealer('DLR-000010', 'Alpha Motors', 1, null),
      dealer('DLR-000011', 'Beta Cars', 0, PAST),
      dealer('DLR-000012', 'Gamma Autos', null, null),
    ])
  })

  it('shows the owner’s passkey status and offers a reset when there is one', async () => {
    renderStaffApp('/dealers')
    await screen.findByText('Alpha Motors')
    expect(within(row('Alpha Motors')).getByText('Set up')).toBeInTheDocument()
    expect(within(row('Beta Cars')).getByText('Overdue')).toBeInTheDocument()
    expect(within(row('Gamma Autos')).getByText('—')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: "Reset owner's passkey for Alpha Motors" })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: "Reset owner's passkey for Beta Cars" })).not.toBeInTheDocument()
  })

  it('resets the owner’s passkey after confirming', async () => {
    vi.mocked(resetOwnerPasskeys).mockResolvedValue(null)
    const user = userEvent.setup()
    renderStaffApp('/dealers')
    await user.click(await screen.findByRole('button', { name: "Reset owner's passkey for Alpha Motors" }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reset Passkey' }))
    expect(resetOwnerPasskeys).toHaveBeenCalledWith('DLR-000010')
    expect(within(row('Alpha Motors')).getByText('Not set up')).toBeInTheDocument()
  })

  it('shows a 503 in the dialog', async () => {
    vi.mocked(resetOwnerPasskeys).mockRejectedValue(new ApiError('passkey reset unavailable, try again shortly', 503))
    const user = userEvent.setup()
    renderStaffApp('/dealers')
    await user.click(await screen.findByRole('button', { name: "Reset owner's passkey for Alpha Motors" }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reset Passkey' }))
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('passkey reset unavailable')
  })
})

describe('sign-in page', () => {
  it('points to the reset on the sign-in page when it stays (back from the sign-in form)', async () => {
    vi.mocked(getCurrentUser).mockRejectedValue(new ApiError('Not authenticated', 401))
    window.sessionStorage.setItem('atoloans.signInStarted', String(Date.now()))
    renderApp('/login')
    expect(await screen.findByText(/Use ‘Forgot password\?’ on the sign-in page/)).toBeInTheDocument()
    window.sessionStorage.clear()
  })
})
