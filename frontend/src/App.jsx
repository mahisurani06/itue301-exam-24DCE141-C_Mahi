
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import NavBar from './components/NavBar'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'

import BookAppointmentPage from './pages/BookAppointmentPage'
import LoginPage from './pages/LoginPage'
import MyAppointmentsPage from './pages/MyAppointmentsPage'

import './App.css'

const DoctorPanel = lazy(() => import('./pages/DoctorPanel'))

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <NavBar />

        <main className="app-main">
          <Suspense
            fallback={
              <p className="page-message">
                Loading doctor tools…
              </p>
            }
          >
            <Routes>
              {/* Default page redirects to Login */}
              <Route
                path="/"
                element={<Navigate to="/login" replace />}
              />

              {/* Login */}
              <Route
                path="/login"
                element={<LoginPage />}
              />

              {/* Book Appointment */}
              <Route
                path="/book"
                element={
                  <ProtectedRoute>
                    <BookAppointmentPage />
                  </ProtectedRoute>
                }
              />

              {/* My Appointments */}
              <Route
                path="/my-appointments"
                element={
                  <ProtectedRoute>
                    <MyAppointmentsPage />
                  </ProtectedRoute>
                }
              />

              {/* Doctor Panel - Lazy Loaded */}
              <Route
                path="/doctor"
                element={
                  <ProtectedRoute
                    role="doctor"
                    unauthorizedTo="/my-appointments"
                  >
                    <DoctorPanel />
                  </ProtectedRoute>
                }
              />

              {/* Unknown URLs */}
              <Route
                path="*"
                element={<Navigate to="/login" replace />}
              />
            </Routes>
          </Suspense>
        </main>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
