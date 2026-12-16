import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../../src/App'
import { AuthProvider } from '../../src/context/AuthContext'
import { getCurrentUser } from '../../src/api/auth'
import { validateZip } from '../../src/api/zip'

vi.mock('../../src/api/auth', () => ({ getCurrentUser: vi.fn(), logout: vi.fn(), changePassword: vi.fn() }))
vi.mock('../../src/api/admin', () => ({ listLenders: vi.fn().mockResolvedValue([]) }))
vi.mock('../../src/api/softPull', () => ({ submitSoftPull: vi.fn() }))
vi.mock('../../src/api/zip', () => ({ validateZip: vi.fn() }))

const DEALER = { dealer_id: 'DLR-000002', email: 'dealer@example.com', name: 'Sam Lee', dealership_name: 'Westside Auto', is_admin: false, must_change_password: false }

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/soft-pull']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  )
}

describe('soft pull address', () => {
  beforeEach(() => {
    vi.mocked(getCurrentUser).mockResolvedValue(DEALER)
  })

  it('asks for the ZIP before city and state', async () => {
    renderPage()
    const zip = await screen.findByLabelText('ZIP Code')
    const city = screen.getByLabelText('City')
    const state = screen.getByLabelText('State')
    // DOM order: ZIP, then city, then state
    expect(zip.compareDocumentPosition(city) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(city.compareDocumentPosition(state) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('fills in city and state from a full ZIP', async () => {
    vi.mocked(validateZip).mockResolvedValue({ zipcode: '85016', valid: true, city: 'Phoenix', state: 'AZ' })
    const user = userEvent.setup()
    renderPage()

    await user.type(await screen.findByLabelText('ZIP Code'), '85-016')
    expect(screen.getByLabelText('ZIP Code')).toHaveValue('85016') // digits only
    expect(validateZip).toHaveBeenCalledWith('85016')
    expect(await screen.findByDisplayValue('Phoenix')).toBeInTheDocument()
    expect(screen.getByLabelText('State')).toHaveValue('AZ')
    expect(screen.getAllByText('Filled in from the ZIP code')).toHaveLength(2)
  })

  it('flags an unknown ZIP and leaves city and state alone', async () => {
    vi.mocked(validateZip).mockResolvedValue({ zipcode: '00000', valid: false, city: null, state: null })
    const user = userEvent.setup()
    renderPage()

    await user.type(await screen.findByLabelText('ZIP Code'), '00000')
    expect(await screen.findByText('Enter a valid 5-digit ZIP code.')).toBeInTheDocument()
    expect(screen.getByLabelText('City')).toHaveValue('')
  })

  it('lets the dealer type city and state when the lookup fails', async () => {
    vi.mocked(validateZip).mockRejectedValue(new Error('offline'))
    const user = userEvent.setup()
    renderPage()

    await user.type(await screen.findByLabelText('ZIP Code'), '85016')
    await user.type(screen.getByLabelText('City'), 'Phoenix')
    expect(screen.queryByText('Enter a valid 5-digit ZIP code.')).not.toBeInTheDocument()
    expect(screen.getByLabelText('City')).toHaveValue('Phoenix')
  })
})

describe('soft pull consent', () => {
  beforeEach(() => {
    vi.mocked(getCurrentUser).mockResolvedValue(DEALER)
  })

  it('authorizes the dealership, not Atoloans, to run the soft inquiry', async () => {
    renderPage()
    const box = await screen.findByRole('checkbox', {
      name: /I authorize Westside Auto to obtain my credit report .* soft inquiry, which does not affect my credit score/,
    })
    expect(box).not.toBeChecked()
  })
})
