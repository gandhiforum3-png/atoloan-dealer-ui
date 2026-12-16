import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../../src/App'
import { AuthProvider } from '../../src/context/AuthContext'
import { getCurrentUser } from '../../src/api/auth'
import { submitSoftPull } from '../../src/api/softPull'
import { getCreditReportLink, getMyApplications } from '../../src/api/applications'
import { validateZip } from '../../src/api/zip'
import { ApiError } from '../../src/api/client'

vi.mock('../../src/api/auth', () => ({ getCurrentUser: vi.fn(), login: vi.fn(), logout: vi.fn(), changePassword: vi.fn() }))
vi.mock('../../src/api/admin', () => ({ listLenders: vi.fn().mockResolvedValue([]) }))
vi.mock('../../src/api/softPull', () => ({ submitSoftPull: vi.fn() }))
vi.mock('../../src/api/zip', () => ({ validateZip: vi.fn() }))
vi.mock('../../src/api/applications', () => ({
  getMyApplications: vi.fn(),
  getMyApplicationsSummary: vi.fn().mockResolvedValue({ total: 0, matched: 0, unmatched: 0, last_7_days: 0 }),
  getCreditReportLink: vi.fn(),
}))

const DEALER = { dealer_id: 'DLR-000002', email: 'dealer@example.com', name: 'Sam Lee', dealership_name: 'Westside Auto', is_admin: false, must_change_password: false }
const inMinutes = (m) => new Date(Date.now() + m * 60_000).toISOString()
const SIGNED = 'https://www.700creditsolution.com/XmlGatewayIframe.aspx?url=abc&signature=s1'
const FRESH = 'https://www.700creditsolution.com/XmlGatewayIframe.aspx?url=abc&signature=s2'

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  )
}

async function runSoftPull(user) {
  await user.type(await screen.findByLabelText('First Name'), 'Jane')
  await user.type(screen.getByLabelText('Last Name'), 'Doe')
  await user.type(screen.getByLabelText('Email Address'), 'jane@example.com')
  await user.type(screen.getByLabelText(/Phone/), '6025550100')
  await user.type(screen.getByLabelText(/Street/), '1 Main St')
  await user.type(screen.getByLabelText('ZIP Code'), '85016')
  await screen.findByDisplayValue('Phoenix')
  await user.selectOptions(screen.getByLabelText(/Vehicle Type/), 'Used')
  await user.click(screen.getByRole('checkbox', { name: /I authorize/ }))
  await user.click(screen.getByRole('button', { name: /Run Soft Pull Inquiry/ }))
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getCurrentUser).mockResolvedValue(DEALER)
  vi.mocked(validateZip).mockResolvedValue({ zipcode: '85016', valid: true, city: 'Phoenix', state: 'AZ' })
})

describe('credit report on the soft pull result', () => {
  it('opens the signed link that came with the result', async () => {
    vi.mocked(submitSoftPull).mockResolvedValue({
      prequal: { score: 712, tier: 'A' },
      application_id: 7,
      credit_report: { url: SIGNED, expires_at: inMinutes(10) },
    })
    const user = userEvent.setup()
    renderAt('/soft-pull')
    await runSoftPull(user)

    await user.click(await screen.findByRole('button', { name: 'View Credit Report' }))

    expect(screen.getByTitle('700Credit credit report')).toHaveAttribute('src', SIGNED)
    expect(getCreditReportLink).not.toHaveBeenCalled()
  })

  it('asks for a fresh link when the one it has is about to expire', async () => {
    vi.mocked(submitSoftPull).mockResolvedValue({
      prequal: { score: 712 },
      application_id: 7,
      credit_report: { url: SIGNED, expires_at: inMinutes(0.1) },
    })
    vi.mocked(getCreditReportLink).mockResolvedValue({ url: FRESH, expires_at: inMinutes(10) })
    const user = userEvent.setup()
    renderAt('/soft-pull')
    await runSoftPull(user)

    await user.click(await screen.findByRole('button', { name: 'View Credit Report' }))

    expect(await screen.findByTitle('700Credit credit report')).toHaveAttribute('src', FRESH)
    expect(getCreditReportLink).toHaveBeenCalledWith(7)
  })
})

describe('credit report from Applications', () => {
  const APP = { id: 42, first_name: 'Jane', last_name: 'Doe', email: 'jane@example.com', created_at: '2026-12-01T10:00:00Z' }

  beforeEach(() => {
    vi.mocked(getMyApplications).mockResolvedValue({ applications: [APP], total: 1 })
  })

  it('loads a fresh link for the application', async () => {
    vi.mocked(getCreditReportLink).mockResolvedValue({ url: FRESH, expires_at: inMinutes(10) })
    const user = userEvent.setup()
    renderAt('/applications')

    await user.click(await screen.findByRole('button', { name: /Show details for Jane Doe/ }))
    await user.click(screen.getByRole('button', { name: 'View Credit Report' }))

    expect(await screen.findByTitle('700Credit credit report')).toHaveAttribute('src', FRESH)
    expect(getCreditReportLink).toHaveBeenCalledWith(42)
  })

  it('says so when there is no report', async () => {
    vi.mocked(getCreditReportLink).mockRejectedValue(new ApiError('no credit report is available for this application', 404))
    const user = userEvent.setup()
    renderAt('/applications')

    await user.click(await screen.findByRole('button', { name: /Show details for Jane Doe/ }))
    await user.click(screen.getByRole('button', { name: 'View Credit Report' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('no credit report is available for this application')
    expect(screen.queryByTitle('700Credit credit report')).not.toBeInTheDocument()
  })

  it('never loads a non-HTTPS link', async () => {
    vi.mocked(getCreditReportLink).mockResolvedValue({ url: 'javascript:alert(1)', expires_at: inMinutes(10) })
    const user = userEvent.setup()
    renderAt('/applications')

    await user.click(await screen.findByRole('button', { name: /Show details for Jane Doe/ }))
    await user.click(screen.getByRole('button', { name: 'View Credit Report' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByTitle('700Credit credit report')).not.toBeInTheDocument()
  })
})

describe('soft pull result boxes', () => {
  async function showResult(result) {
    vi.mocked(submitSoftPull).mockResolvedValue(result)
    const user = userEvent.setup()
    renderAt('/soft-pull')
    await runSoftPull(user)
    await screen.findByText('Credit Score')
  }

  it('leaves out what 700Credit did not send and shows the lender tier', async () => {
    await showResult({
      prequal: { score: 661, tier: null, score_range: null },
      best_bank: { bank_id: 3, bank_name: 'Desert Credit Union', tier_name: 'Tier B', interest_rate: '7.49%' },
      matched_banks: [{ bank_id: 3, bank_name: 'Desert Credit Union', tier_name: 'Tier B', interest_rate: '7.49%' }],
    })
    expect(screen.getByText('661')).toBeInTheDocument()
    expect(screen.getByText('Lender Tier')).toBeInTheDocument()
    expect(screen.getByText('Tier B')).toBeInTheDocument()
    expect(screen.queryByText('Score Range')).not.toBeInTheDocument()
    expect(screen.queryByText('—')).not.toBeInTheDocument()
  })

  it("prefers 700Credit's own tier and shows a range when sent", async () => {
    await showResult({
      prequal: { score: null, tier: 'Tier 1', score_range: '650-674' },
      best_bank: { bank_id: 3, bank_name: 'Desert Credit Union', tier_name: 'Tier B' },
    })
    expect(screen.getByText('Tier 1')).toBeInTheDocument()
    expect(screen.queryByText('Lender Tier')).not.toBeInTheDocument()
    expect(screen.getByText('650-674')).toBeInTheDocument()
  })

  it('shows only the score when there is no tier from either source', async () => {
    await showResult({ prequal: { score: 661 } })
    expect(screen.queryByText(/Tier/)).not.toBeInTheDocument()
    expect(screen.queryByText('Score Range')).not.toBeInTheDocument()
  })
})

describe('soft pull credit bureau', () => {
  beforeEach(() => {
    vi.mocked(submitSoftPull).mockResolvedValue({ prequal: { score: 700 } })
  })

  it('defaults to TransUnion', async () => {
    const user = userEvent.setup()
    renderAt('/soft-pull')
    expect(await screen.findByLabelText('Credit Bureau')).toHaveDisplayValue('TransUnion')
    await runSoftPull(user)
    expect(submitSoftPull).toHaveBeenCalledWith(expect.objectContaining({ bureau: 'TU' }))
  })

  it('sends the bureau the dealer picked', async () => {
    const user = userEvent.setup()
    renderAt('/soft-pull')
    await user.selectOptions(await screen.findByLabelText('Credit Bureau'), 'Experian')
    await runSoftPull(user)
    expect(submitSoftPull).toHaveBeenCalledWith(expect.objectContaining({ bureau: 'XPN' }))
  })
})

describe('credit bureau in results', () => {
  it('names the bureau under the score', async () => {
    vi.mocked(submitSoftPull).mockResolvedValue({ prequal: { score: 661, bureau: 'XPN' } })
    const user = userEvent.setup()
    renderAt('/soft-pull')
    await runSoftPull(user)
    expect(await screen.findByText('661')).toBeInTheDocument()
    expect(screen.getAllByText('Experian').some((el) => el.tagName === 'P')).toBe(true)
  })

  it('shows the saved bureau in application details', async () => {
    vi.mocked(getMyApplications).mockResolvedValue({
      applications: [{ id: 9, first_name: 'Jane', last_name: 'Doe', created_at: '2026-12-01T10:00:00Z', prequal_bureau: 'EFX' }],
      total: 1,
    })
    const user = userEvent.setup()
    renderAt('/applications')
    await user.click(await screen.findByRole('button', { name: /Show details for Jane Doe/ }))
    expect(screen.getByText('Credit Bureau')).toBeInTheDocument()
    expect(screen.getByText('Equifax')).toBeInTheDocument()
  })
})

describe('no lender match: says why', () => {
  async function pull(user, { price = '', down = '' } = {}) {
    vi.mocked(submitSoftPull).mockResolvedValue({ prequal: { score: 661 }, matched_banks: [] })
    renderAt('/soft-pull')
    await screen.findByLabelText('First Name')
    if (price) await user.type(screen.getByLabelText(/Vehicle Price/), price)
    if (down) await user.type(screen.getByLabelText(/Down Payment/), down)
    await runSoftPull(user)
  }

  it('asks for the vehicle price only when none was given', async () => {
    const user = userEvent.setup()
    await pull(user)
    expect(await screen.findByText(/Add the vehicle price to match lenders/)).toBeInTheDocument()
  })

  it('with a price, says no lender in the network matches, not that the price is missing', async () => {
    const user = userEvent.setup()
    await pull(user, { price: '45000', down: '3400' })
    const note = await screen.findByText(/No lender in your network matches this applicant/)
    expect(note).not.toHaveTextContent(/vehicle price/i)
  })

  it('a down payment covering the price leaves no loan to match', async () => {
    const user = userEvent.setup()
    await pull(user, { price: '20000', down: '20000' })
    expect(await screen.findByText(/The down payment covers the vehicle price/)).toBeInTheDocument()
  })
})
