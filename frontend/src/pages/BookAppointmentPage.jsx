import axios from 'axios'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api'
import { useAuth } from '../context/useAuth'

const TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
]

const VISIT_TYPES = [
  { value: 'in-person', label: 'In-person' },
  { value: 'video', label: 'Video' },
]

function BookAppointmentPage() {
  const { token, logout } = useAuth()
  const navigate = useNavigate()
  const [doctors, setDoctors] = useState([])
  const [doctorId, setDoctorId] = useState('')
  const [date, setDate] = useState('')
  const [timeSlot, setTimeSlot] = useState('')
  const [visitType, setVisitType] = useState('in-person')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function fetchDoctors() {
      try {
        const response = await api.get('/v1/doctors', {
          signal: controller.signal,
        })
        const responseData = response.data
        const doctorList = Array.isArray(responseData)
          ? responseData
          : responseData?.doctors ?? responseData?.data

        if (!Array.isArray(doctorList)) {
          throw new Error('The doctors response has an unexpected format.')
        }

        setDoctors(doctorList)
      } catch (requestError) {
        if (!axios.isCancel(requestError)) {
          setError(
            requestError.response?.data?.message ??
              requestError.message ??
              'Unable to load doctors.',
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    fetchDoctors()
    return () => controller.abort()
  }, [])

  const selectedDoctor = useMemo(
    () => doctors.find((doctor) => (doctor._id ?? doctor.id) === doctorId),
    [doctors, doctorId],
  )

  const payableFee = selectedDoctor
    ? visitType === 'video'
      ? Math.round(Number(selectedDoctor.consultationFee) * 0.8)
      : Number(selectedDoctor.consultationFee)
    : null

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) {
      return
    }

    setError('')
    setSuccess('')
    setSubmitting(true)

    try {
      const response = await api.post(
        '/v1/appointments',
        { doctorId, date, timeSlot, visitType },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      const appointment =
        response.data?.appointment ??
        response.data?.data?.appointment ??
        response.data?.data ??
        response.data
      const appointmentNo = appointment?.appointmentNo

      if (!appointmentNo) {
        throw new Error('The server did not return an appointment number.')
      }

      setSuccess(`Appointment booked successfully. Appointment number: ${appointmentNo}`)
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        logout()
        navigate('/', { replace: true })
        return
      }

      const serverMessage =
        requestError.response?.data?.message ??
        requestError.response?.data?.error
      setError(
        serverMessage ??
          (requestError.response?.status === 409
            ? 'This appointment slot is already booked. Please choose another time.'
            : requestError.message ?? 'Unable to book the appointment. Please try again.'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="page-card">
      <p className="eyebrow">Appointments</p>
      <h1>Book an appointment</h1>
      <p className="page-intro">Choose a doctor and an available visit time.</p>

      {loading && <p className="page-message">Loading doctors...</p>}
      {error && <p className="message message-error" role="alert">{error}</p>}
      {success && <p className="message message-success" role="status">{success}</p>}

      {!loading && !error && doctors.length === 0 && (
        <p className="page-message">No doctors are available right now.</p>
      )}

      <form className="booking-form" onSubmit={handleSubmit}>
        <label>
          Doctor
          <select
            required
            value={doctorId}
            onChange={(event) => setDoctorId(event.target.value)}
            disabled={loading || Boolean(error) || submitting}
          >
            <option value="">Select a doctor</option>
            {doctors.map((doctor) => {
              const id = doctor._id ?? doctor.id
              return (
                <option key={id} value={id} disabled={doctor.isAvailable === false}>
                  {doctor.name} — {doctor.specialization}
                  {doctor.isAvailable === false ? ' (Unavailable)' : ''}
                </option>
              )
            })}
          </select>
        </label>

        <label>
          Date
          <input
            type="date"
            required
            value={date}
            disabled={submitting}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>

        <label>
          Time slot
          <select
            required
            value={timeSlot}
            disabled={submitting}
            onChange={(event) => setTimeSlot(event.target.value)}
          >
            <option value="">Select a time</option>
            {TIME_SLOTS.map((slot) => (
              <option key={slot} value={slot}>{slot}</option>
            ))}
          </select>
        </label>

        <label>
          Visit type
          <select
            value={visitType}
            disabled={submitting}
            onChange={(event) => setVisitType(event.target.value)}
          >
            {VISIT_TYPES.map((type) => (
              <option key={type.value} value={type.value}>{type.label}</option>
            ))}
          </select>
        </label>
        <button className="button button-primary" type="submit" disabled={loading || submitting || !selectedDoctor}>
          {submitting ? 'Booking...' : 'Book appointment'}
        </button>
      </form>

      <p className="fee-summary" aria-live="polite">
        Payable fee:{' '}
        <strong>{payableFee === null || !Number.isFinite(payableFee) ? 'Select a doctor' : `₹${payableFee}`}</strong>
      </p>
    </section>
  )
}

export default BookAppointmentPage
