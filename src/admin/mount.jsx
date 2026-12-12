import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { getCurrentStaff } from '../api/staff'
import { AuthProvider } from '../context/AuthContext'
import AdminApp from './AdminApp.jsx'

document.title = 'Atoloan Staff'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider loadUser={getCurrentStaff}>
        <AdminApp />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
)
