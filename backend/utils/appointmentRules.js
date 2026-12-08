const ALLOWED_TIME_SLOTS = Object.freeze([
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "12:00",
  "12:30",
]);

const ALLOWED_VISIT_TYPES = Object.freeze(["in-person", "video"]);

const ALLOWED_APPOINTMENT_STATUSES = Object.freeze([
  "booked",
  "checked-in",
  "in-consultation",
  "completed",
  "cancelled",
]);

const APPOINTMENT_STATUS_SEQUENCE = Object.freeze([
  "booked",
  "checked-in",
  "in-consultation",
  "completed",
]);

function getNextAppointmentStatus(status) {
  const currentIndex = APPOINTMENT_STATUS_SEQUENCE.indexOf(status);
  return currentIndex >= 0
    ? APPOINTMENT_STATUS_SEQUENCE[currentIndex + 1] ?? null
    : null;
}

function calculateAppointmentFee(consultationFee, visitType) {
  if (!Number.isFinite(consultationFee) || consultationFee < 0) {
    throw new RangeError("consultationFee must be a non-negative finite number");
  }

  if (!ALLOWED_VISIT_TYPES.includes(visitType)) {
    throw new RangeError(`Unsupported visit type: ${visitType}`);
  }

  return visitType === "video"
    ? Math.round(consultationFee * 0.8)
    : consultationFee;
}

module.exports = {
  ALLOWED_TIME_SLOTS,
  ALLOWED_VISIT_TYPES,
  ALLOWED_APPOINTMENT_STATUSES,
  APPOINTMENT_STATUS_SEQUENCE,
  calculateAppointmentFee,
  getNextAppointmentStatus,
};
