import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api'
import AppointmentCard from '../components/AppointmentCard'
import { useAuth } from '../context/useAuth'

const STATUS_FILTERS = [
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled',
]

const VISIT_TYPE_FILTERS = ['in-person', 'video']

function getAppointments(responseData) {
  const appointments = Array.isArray(responseData)
    ? responseData
    : responseData?.appointments ??
      responseData?.data?.appointments ??
      responseData?.data

  if (!Array.isArray(appointments)) {
    throw new Error('Unexpected appointments response format.')
  }

  return appointments
}

function getAppointmentFromResponse(responseData) {
  const appointment =
    responseData?.appointment ?? responseData?.data?.appointment ?? responseData?.data ?? responseData

  if (!appointment || typeof appointment !== 'object' || Array.isArray(appointment)) {
    throw new Error('Unexpected cancellation response format.')
  }

  return appointment
}

function MyAppointmentsPage() {
  const { token, logout } = useAuth()
  const navigate = useNavigate()
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [visitTypeFilter, setVisitTypeFilter] = useState('all')
  const [cancellingId, setCancellingId] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    async function fetchAppointments() {
      try {
        const response = await api.get('/v1/appointments/my', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        setAppointments(getAppointments(response.data))
      } catch (requestError) {
        if (controller.signal.aborted) {
          return
        }

        if (requestError.response?.status === 401) {
          logout()
          navigate('/', { replace: true })
          return
        }

        setError('Unable to load your appointments. Please try again.')
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    fetchAppointments()
    return () => controller.abort()
  }, [token, logout, navigate])

  const filteredAppointments = useMemo(
    () =>
      appointments.filter(
        (appointment) =>
          (statusFilter === 'all' || appointment.status === statusFilter) &&
          (visitTypeFilter === 'all' || appointment.visitType === visitTypeFilter),
      ),
    [appointments, statusFilter, visitTypeFilter],
  )

  async function cancelAppointment(appointmentNo) {
    const appointment = appointments.find(
      (item) => item.appointmentNo === appointmentNo,
    )
    const appointmentId = appointment?._id ?? appointment?.id

    if (!appointmentId || appointment.status !== 'booked' || cancellingId) {
      return
    }

    setError('')
    setCancellingId(appointmentId)

    try {
      const response = await api.patch(
        `/v1/appointments/${encodeURIComponent(appointmentId)}/cancel`,
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      )
      const updatedAppointment = getAppointmentFromResponse(response.data)

      setAppointments((currentAppointments) =>
        currentAppointments.map((item) =>
          (item._id ?? item.id) === appointmentId
            ? { ...item, ...updatedAppointment }
            : item,
        ),
      )
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        logout()
        navigate('/', { replace: true })
        return
      }

      setError(
        requestError.response?.data?.message ??
          'Unable to cancel this appointment. Please try again.',
      )
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <section className="page-card">
      <p className="eyebrow">Appointments</p>
      <h1>My appointments</h1>

      {error && <p className="message message-error" role="alert">{error}</p>}

      <div className="appointment-filters">
        <label>
          Status
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All</option>
            {STATUS_FILTERS.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
        </label>
        <label>
          Visit type
          <select
            value={visitTypeFilter}
            onChange={(event) => setVisitTypeFilter(event.target.value)}
          >
            <option value="all">All</option>
            {VISIT_TYPE_FILTERS.map((visitType) => (
              <option key={visitType} value={visitType}>{visitType}</option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <p className="page-message" role="status">Loading appointments...</p>
      ) : appointments.length === 0 ? (
        <p className="page-message">You have no appointments yet.</p>
      ) : filteredAppointments.length === 0 ? (
        <p className="page-message">No appointments match these filters.</p>
      ) : (
        <div className="appointment-list">
          {filteredAppointments.map((appointment) => (
            <AppointmentCard
              key={appointment._id ?? appointment.id ?? appointment.appointmentNo}
              appointmentNo={appointment.appointmentNo}
              doctorName={
                appointment.doctorName ??
                appointment.doctorId?.name ??
                appointment.doctor?.name ??
                '—'
              }
              date={appointment.date}
              timeSlot={appointment.timeSlot}
              visitType={appointment.visitType}
              status={appointment.status}
              fee={appointment.fee}
              onCancel={cancelAppointment}
            />
          ))}
        </div>
      )}
    </section>
  )
}

export default MyAppointmentsPage
