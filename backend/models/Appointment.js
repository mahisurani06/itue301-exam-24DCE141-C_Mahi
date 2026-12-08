const mongoose = require("mongoose");
const {
  ALLOWED_APPOINTMENT_STATUSES,
  ALLOWED_TIME_SLOTS,
  ALLOWED_VISIT_TYPES,
} = require("../utils/appointmentRules");
const ACTIVE_SLOT_STATUSES = ALLOWED_APPOINTMENT_STATUSES.filter(
  (status) => status !== "cancelled",
);

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNo: {
      type: String,
      required: true,
      unique: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    timeSlot: {
      type: String,
      required: true,
      enum: ALLOWED_TIME_SLOTS,
    },
    visitType: {
      type: String,
      enum: ALLOWED_VISIT_TYPES,
      default: "in-person",
    },
    fee: {
      type: Number,
      min: 0,
    },
    status: {
      type: String,
      enum: ALLOWED_APPOINTMENT_STATUSES,
      default: "booked",
    },
  },
  { timestamps: true },
);

appointmentSchema.index(
  { doctorId: 1, date: 1, timeSlot: 1 },
  {
    name: "active_doctor_slot_unique",
    unique: true,
    partialFilterExpression: {
      status: { $in: ACTIVE_SLOT_STATUSES },
    },
  },
);
appointmentSchema.index({ patientId: 1, date: -1 });

module.exports =
  mongoose.models.Appointment || mongoose.model("Appointment", appointmentSchema);
