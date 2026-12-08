const mongoose = require("mongoose");
const {
  ALLOWED_TIME_SLOTS,
  ALLOWED_VISIT_TYPES,
} = require("../utils/appointmentRules");

function validateAppointment(request, response, next) {
  const errors = [];
  const { doctorId, date, timeSlot, visitType = "in-person" } = request.body ?? {};

  if (!mongoose.isValidObjectId(doctorId)) {
    errors.push({ field: "doctorId", message: "A valid doctorId is required." });
  }

  const appointmentDate = new Date(date);
  if (typeof date !== "string" || !date.trim() || Number.isNaN(appointmentDate.getTime())) {
    errors.push({ field: "date", message: "A valid appointment date is required." });
  } else {
    const dateToCheck = new Date(appointmentDate);
    const today = new Date();
    dateToCheck.setUTCHours(0, 0, 0, 0);
    today.setUTCHours(0, 0, 0, 0);
    if (dateToCheck < today) {
      errors.push({ field: "date", message: "Appointment date cannot be in the past." });
    }
  }

  if (!ALLOWED_TIME_SLOTS.includes(timeSlot)) {
    errors.push({ field: "timeSlot", message: "A valid appointment time slot is required." });
  }

  if (!ALLOWED_VISIT_TYPES.includes(visitType)) {
    errors.push({ field: "visitType", message: "Visit type must be in-person or video." });
  }

  if (errors.length > 0) {
    return response.status(400).json({
      success: false,
      message: "Invalid appointment input.",
      errors,
    });
  }

  return next();
}

module.exports = validateAppointment;
