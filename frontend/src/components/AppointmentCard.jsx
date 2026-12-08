const STATUS_COLORS = {
  booked: 'status-booked',
  'checked-in': 'status-checked-in',
  'in-consultation': 'status-in-consultation',
  completed: 'status-completed',
  cancelled: 'status-cancelled',
}

function formatDate(date) {
  const value = new Date(date)

  if (Number.isNaN(value.getTime())) {
    return 'Invalid date'
  }

  const day = String(value.getDate()).padStart(2, '0')
  const month = String(value.getMonth() + 1).padStart(2, '0')
  return `${day}/${month}/${value.getFullYear()}`
}

function AppointmentCard({
  appointmentNo,
  doctorName,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel,
}) {
  const statusClass = STATUS_COLORS[status] ?? 'status-unknown'

  return (
    <article className="appointment-card">
      <div className="appointment-card-heading">
        <div>
          <p className="eyebrow">Appointment</p>
          <h2>{appointmentNo}</h2>
        </div>
        <span className={`status-badge ${statusClass}`}>{status}</span>
      </div>
      <dl className="appointment-details">
        <div>
          <dt>Doctor</dt>
          <dd>{doctorName}</dd>
        </div>
        <div>
          <dt>Date</dt>
          <dd>{formatDate(date)}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{timeSlot}</dd>
        </div>
        <div>
          <dt>Visit type</dt>
          <dd>
            {visitType === 'video' ? (
              <span className="visit-badge">VIDEO</span>
            ) : (
              'In-person'
            )}
          </dd>
        </div>
        <div>
          <dt>Fee</dt>
          <dd>{Number.isFinite(Number(fee)) ? `₹${Number(fee).toFixed(2)}` : '—'}</dd>
        </div>
      </dl>
      {status === 'booked' && (
        <button
          className="button button-secondary"
          type="button"
          onClick={() => onCancel(appointmentNo)}
        >
          Cancel
        </button>
      )}
    </article>
  )
}

export default AppointmentCard
