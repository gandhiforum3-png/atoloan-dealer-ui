import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../../src/App'
import AdminApp from '../../src/admin/AdminApp'
import { getCurrentStaff } from '../../src/api/staff'
import { AuthProvider } from '../../src/context/AuthContext'
import { getCurrentUser } from '../../src/api/auth'
import { getAllApplicationsSummary, getLender, listAllApplications, listLenders, setLenderApproval } from '../../src/api/admin'
import { listDealers } from '../../src/api/dealers'
import { getMyApplications, getMyApplicationsSummary } from '../../src/api/applications'

vi.mock('../../src/api/staff', () => ({
  getCurrentStaff: vi.fn(), listStaff: vi.fn(), inviteStaff: vi.fn(), updateStaff: vi.fn(), resetStaffPasskey: vi.fn(),
}))

vi.mock('../../src/api/auth', () => ({
  getCurrentUser: vi.fn(),
  logout: vi.fn(),
  changePassword: vi.fn(),
}))

// vite.config sets mockReset — implementations are (re)applied in beforeEach
vi.mock('../../src/api/applications', () => ({
  getMyApplications: vi.fn(),
  getMyApplicationsSummary: vi.fn(),
}))

vi.mock('../../src/api/admin', () => ({
  listLenders: vi.fn(),
  getLender: vi.fn(),
  setLenderApproval: vi.fn(),
  rejectLender: vi.fn(),
  listAllApplications: vi.fn(),
  getAllApplicationsSummary: vi.fn(),
}))

vi.mock('../../src/api/dealers', () => ({
  listDealers: vi.fn(),
  createDealer: vi.fn(),
  updateDealer: vi.fn(),
  resetDealerPassword: vi.fn(),
  resetOwnerPasskeys: vi.fn(),
}))

const DEALER = {
  dealer_id: 'DLR-000004',
  email: 'manager@westsideauto.com',
  name: 'Andrew Miller',
  dealership_name: 'Westside Auto Group',
  role: 'owner',
  must_change_password: false,
}
const STAFF = { staff_id: 'STF-000001', email: 'ana@atoloans.com', name: 'Ana Staff' }

const PENDING = { id: 7, name: 'Alpha CU', approval_status: 'pending', submitted_by: { dealer_id: 'DLR-000004', dealership_name: 'Westside Auto Group' }, submitted_at: '2026-10-01T00:00:00Z' }
const APPROVED = { id: 8, name: 'Zeta CU', approval_status: 'approved', submitted_by: null, submitted_at: null }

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

describe('admin area', () => {
  beforeEach(() => {
    vi.mocked(listLenders).mockResolvedValue([PENDING, APPROVED])
    vi.mocked(listDealers).mockResolvedValue([])
    vi.mocked(getMyApplications).mockResolvedValue({ applications: [], total: 0 })
    vi.mocked(getMyApplicationsSummary).mockResolvedValue({ total: 7, matched: 3, unmatched: 4, last_7_days: 2 })
  })

  it('Dealer Hub has no admin navigation or pages (staff have their own site)', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(DEALER)
    renderApp('/dashboard')
    expect(await screen.findByText('Hello, Andrew')).toBeInTheDocument()
    for (const name of [/Lender Approvals/, /All Applications/, /^Dealers$/, /^Customers$/, /^Staff$/]) {
      expect(screen.queryByRole('link', { name })).not.toBeInTheDocument()
    }
    expect(listLenders).not.toHaveBeenCalled()
  })

  it('Dealer Hub sends the old admin paths to the dashboard', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(DEALER)
    renderApp('/admin/lenders')
    expect(await screen.findByText('Hello, Andrew')).toBeInTheDocument()
    expect(listLenders).not.toHaveBeenCalled()
  })

  it('the staff site shows the staff navigation with a pending-lender count', async () => {
    vi.mocked(getCurrentStaff).mockResolvedValue(STAFF)
    renderStaffApp('/lenders')
    expect(await screen.findByLabelText('1 pending')).toBeInTheDocument()
    for (const name of [/Lender Approvals/, /All Applications/, /Dealers/, /Customers/, /Staff/]) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument()
    }
    expect(screen.getByText('Atoloan staff')).toBeInTheDocument()
  })

  it('dashboard stats come from the server-side summary', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(DEALER)
    renderApp('/dashboard')
    expect(await screen.findByText('7')).toBeInTheDocument()
  })

  it('lists pending lenders first and approves from the review dialog', async () => {
    const user = userEvent.setup()
    vi.mocked(getCurrentStaff).mockResolvedValue(STAFF)
    vi.mocked(getLender).mockResolvedValue({ ...PENDING, rate_sheet: { credit_union_info: { name: 'Alpha CU' }, loan_programs: [] } })
    vi.mocked(setLenderApproval).mockResolvedValue({ ...PENDING, approval_status: 'approved' })
    renderStaffApp('/lenders')

    // Default filter is the work queue: only the pending lender
    const table = await screen.findByRole('table')
    expect(within(table).getByText('Alpha CU')).toBeInTheDocument()
    expect(within(table).queryByText('Zeta CU')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Review Alpha CU' }))
    const dialog = await screen.findByRole('dialog', { name: 'Alpha CU' })
    await user.click(await within(dialog).findByRole('button', { name: 'Approve lender' }))

    expect(setLenderApproval).toHaveBeenCalledWith(7, 'approved')
    expect(await screen.findByRole('status')).toHaveTextContent('Alpha CU is approved')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('requires an explicit confirmation before rejecting', async () => {
    const user = userEvent.setup()
    vi.mocked(getCurrentStaff).mockResolvedValue(STAFF)
    vi.mocked(getLender).mockResolvedValue({ ...PENDING, rate_sheet: {} })
    renderStaffApp('/lenders')

    await user.click(await screen.findByRole('button', { name: 'Review Alpha CU' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(await within(dialog).findByRole('button', { name: 'Reject…' }))
    expect(within(dialog).getByRole('button', { name: 'Reject and remove' })).toBeInTheDocument()
    expect(within(dialog).getByText(/permanently remove/)).toBeInTheDocument()
  })

  it('searches customers on submit, not per keystroke', async () => {
    vi.mocked(getCurrentStaff).mockResolvedValue(STAFF)
    vi.mocked(listAllApplications).mockResolvedValue({ applications: [], total: 0 })
    vi.mocked(getAllApplicationsSummary).mockResolvedValue({ total: 0, matched: 0, unmatched: 0, last_7_days: 0 })
    const user = userEvent.setup()
    renderStaffApp('/applications')

    const box = await screen.findByLabelText('Customer')
    await user.type(box, 'jane@example.com')
    expect(listAllApplications).not.toHaveBeenCalledWith(expect.objectContaining({ search: 'jane@example.com' }))

    await user.click(screen.getByRole('button', { name: 'Search' }))
    expect(listAllApplications).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'jane@example.com', offset: 0 }))
    expect(getAllApplicationsSummary).toHaveBeenLastCalledWith({ dealerId: '', search: 'jane@example.com' })
    expect(await screen.findByText(/No customer matches/)).toBeInTheDocument()
  })
})
