import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import AdminApp from '../../src/admin/AdminApp'
import { AuthProvider } from '../../src/context/AuthContext'
import { ApiError } from '../../src/api/client'
import { browser } from '../../src/api/gateway'
import { getCurrentStaff, inviteStaff, listStaff, resetStaffPasskey, updateStaff } from '../../src/api/staff'
import { listLenders } from '../../src/api/admin'

// The staff site (VITE_SITE=admin, admin.<domain>): signed in through /admin/me, a passkey at
// auth.<domain> behind the gateway on admin-api.<domain>.

vi.mock('../../src/api/staff', () => ({
  getCurrentStaff: vi.fn(),
  listStaff: vi.fn(),
  inviteStaff: vi.fn(),
  updateStaff: vi.fn(),
  resetStaffPasskey: vi.fn(),
}))
vi.mock('../../src/api/admin', () => ({
  listLenders: vi.fn(),
  getLender: vi.fn(),
  setLenderApproval: vi.fn(),
  rejectLender: vi.fn(),
  listAllApplications: vi.fn(),
  getAllApplicationsSummary: vi.fn(),
}))

const ME = { staff_id: 'STF-000001', email: 'ana@atoloans.com', name: 'Ana Staff' }
const staffMember = (id, name, fields = {}) => ({
  staff_id: id,
  email: `${name.toLowerCase()}@atoloans.com`,
  name,
  active: true,
  created_at: '2026-11-01T00:00:00Z',
  last_login_at: null,
  passkeys: 1,
  ...fields,
})
const STAFF = [
  staffMember('STF-000001', 'Ana', { last_login_at: '2026-12-01T00:00:00Z' }), // the signed-in staff member
  staffMember('STF-000002', 'Ben'),
  staffMember('STF-000003', 'Cleo', { passkeys: 0 }),
]

function renderStaffApp(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider loadUser={getCurrentStaff}>
        <AdminApp />
      </AuthProvider>
    </MemoryRouter>
  )
}

const row = (name) => within(screen.getByRole('table')).getByText(name).closest('tr')

beforeEach(() => {
  vi.mocked(listLenders).mockResolvedValue([])
})

describe('signing in', () => {
  let assign
  beforeEach(() => {
    vi.stubEnv('VITE_API_URL', 'https://admin-api.example.com')
    assign = vi.spyOn(browser, 'assign').mockImplementation(() => {})
  })
  afterEach(() => {
    window.sessionStorage.clear()
    vi.unstubAllEnvs()
  })

  const LENDERS_SIGN_IN = `https://admin-api.example.com/oauth2/start?rd=${encodeURIComponent(`${window.location.origin}/lenders`)}`

  it('signed out: straight to the sign-in form, once, never a password form here', async () => {
    vi.mocked(getCurrentStaff).mockRejectedValue(new ApiError('Not authenticated', 401))
    renderStaffApp('/staff')

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith(LENDERS_SIGN_IN))
    expect(assign).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('heading', { name: 'Atoloan Staff' })).toBeInTheDocument()
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument()
  })

  it('back signed out right after that: stays, with a button, instead of bouncing or looping', async () => {
    vi.mocked(getCurrentStaff).mockRejectedValue(new ApiError('Not authenticated', 401))
    window.sessionStorage.setItem('atoloans.signInStarted', String(Date.now() - 5000))
    const user = userEvent.setup()
    renderStaffApp('/login')

    const button = await screen.findByRole('button', { name: 'Sign in' })
    expect(assign).not.toHaveBeenCalled()
    await user.click(button)
    expect(assign).toHaveBeenCalledWith(LENDERS_SIGN_IN)
  })

  it('just signed out: says so and waits for a click', async () => {
    vi.mocked(getCurrentStaff).mockRejectedValue(new ApiError('Not authenticated', 401))
    renderStaffApp('/login?signed_out=1')
    expect(await screen.findByText('You\u2019re signed out.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(assign).not.toHaveBeenCalled()
  })

  it('an old attempt does not hold the page back', async () => {
    vi.mocked(getCurrentStaff).mockRejectedValue(new ApiError('Not authenticated', 401))
    window.sessionStorage.setItem('atoloans.signInStarted', String(Date.now() - 3 * 60 * 1000))
    renderStaffApp('/login')
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith(LENDERS_SIGN_IN))
  })

  it('signed in: the staff site, with the staff member in the header', async () => {
    vi.mocked(getCurrentStaff).mockResolvedValue(ME)
    vi.mocked(listStaff).mockResolvedValue(STAFF)
    window.sessionStorage.setItem('atoloans.signInStarted', String(Date.now()))
    renderStaffApp('/login')
    expect(await screen.findByText('Ana Staff')).toBeInTheDocument()
    expect(window.sessionStorage.getItem('atoloans.signInStarted')).toBeNull()
    expect(screen.getByText('Atoloan staff')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sign in' })).not.toBeInTheDocument()
  })

  it('an unknown path goes to the lender queue', async () => {
    vi.mocked(getCurrentStaff).mockResolvedValue(ME)
    renderStaffApp('/somewhere')
    expect(await screen.findByRole('heading', { level: 1, name: /Lender/ })).toBeInTheDocument()
  })
})

describe('Staff page', () => {
  beforeEach(() => {
    vi.mocked(getCurrentStaff).mockResolvedValue(ME)
    vi.mocked(listStaff).mockResolvedValue(STAFF)
  })

  it('lists staff with their passkey state, last sign-in and status', async () => {
    renderStaffApp('/staff')
    await screen.findByText('Ben')
    expect(within(row('Ben')).getByText('Set up')).toBeInTheDocument()
    expect(within(row('Cleo')).getByText('Invite pending')).toBeInTheDocument()
    expect(within(row('Ben')).getByText('Never signed in')).toBeInTheDocument()
    expect(within(row('Ben')).getByText('Active')).toBeInTheDocument()
  })

  it('never offers to deactivate or reset yourself', async () => {
    renderStaffApp('/staff')
    await screen.findByText('Ben')
    expect(within(row('Ana')).getByText('(you)')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Deactivate Ana' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reset sign-in for Ana' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Deactivate Ben' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reset sign-in for Ben' })).toBeInTheDocument()
  })

  it('invites a staff member and says where the link went', async () => {
    vi.mocked(inviteStaff).mockResolvedValue(staffMember('STF-000004', 'Dev', { passkeys: 0 }))
    const user = userEvent.setup()
    renderStaffApp('/staff')
    await user.click(await screen.findByRole('button', { name: /Invite Staff Member/ }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('Name'), ' Dev ')
    await user.type(within(dialog).getByLabelText('Email'), 'dev@atoloans.com')
    await user.click(within(dialog).getByRole('button', { name: 'Send Invite' }))

    expect(inviteStaff).toHaveBeenCalledWith({ email: 'dev@atoloans.com', name: 'Dev' })
    expect(await screen.findByRole('status')).toHaveTextContent('Invite sent to dev@atoloans.com; the link works once for 72 hours.')
    expect(within(row('Dev')).getByText('Invite pending')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows a 409 in place, keeping the form', async () => {
    vi.mocked(inviteStaff).mockRejectedValue(new ApiError('a staff member with that email already exists', 409))
    const user = userEvent.setup()
    renderStaffApp('/staff')
    await user.click(await screen.findByRole('button', { name: /Invite Staff Member/ }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('Name'), 'Ben')
    await user.type(within(dialog).getByLabelText('Email'), 'ben@atoloans.com')
    await user.click(within(dialog).getByRole('button', { name: 'Send Invite' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('already exists')
    expect(within(dialog).getByLabelText('Email')).toHaveValue('ben@atoloans.com')
  })

  it('deactivates after confirming, and reactivates', async () => {
    vi.mocked(updateStaff)
      .mockResolvedValueOnce({ ...STAFF[1], active: false })
      .mockResolvedValueOnce({ ...STAFF[1], active: true })
    const user = userEvent.setup()
    renderStaffApp('/staff')
    await user.click(await screen.findByRole('button', { name: 'Deactivate Ben' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Deactivate' }))
    expect(updateStaff).toHaveBeenCalledWith('STF-000002', { active: false })
    expect(await within(row('Ben')).findByText('Inactive')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Reactivate Ben' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reactivate' }))
    expect(updateStaff).toHaveBeenLastCalledWith('STF-000002', { active: true })
    expect(await within(row('Ben')).findByText('Active')).toBeInTheDocument()
  })

  it('a 409 on deactivating (e.g. the last active staff member) stays in the dialog', async () => {
    vi.mocked(updateStaff).mockRejectedValue(new ApiError('at least one active staff member must remain', 409))
    const user = userEvent.setup()
    renderStaffApp('/staff')
    await user.click(await screen.findByRole('button', { name: 'Deactivate Ben' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Deactivate' }))
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('at least one active staff member')
    expect(within(row('Ben')).getByText('Active')).toBeInTheDocument()
  })

  it('resets a sign-in after confirming: invite pending, and says a new link went out', async () => {
    vi.mocked(resetStaffPasskey).mockResolvedValue(null)
    const user = userEvent.setup()
    renderStaffApp('/staff')
    await user.click(await screen.findByRole('button', { name: 'Reset sign-in for Ben' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent(/clears .*password, removes their\s+passkeys, signs them out everywhere and emails them a new invite link/)
    await user.click(within(dialog).getByRole('button', { name: 'Reset Sign-in' }))

    expect(resetStaffPasskey).toHaveBeenCalledWith('STF-000002')
    expect(await within(row('Ben')).findByText('Invite pending')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('New invite sent to ben@atoloans.com')
  })

  it('says so when the list can’t load (403 or 503)', async () => {
    vi.mocked(listStaff).mockRejectedValue(new ApiError('staff accounts unavailable', 503))
    renderStaffApp('/staff')
    expect(await screen.findByText('Couldn’t load staff'.replace('’', "'"))).toBeInTheDocument()
    expect(screen.getByText('staff accounts unavailable')).toBeInTheDocument()
  })
})
