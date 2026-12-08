const crypto = require("node:crypto");
const express = require("express");
const mongoose = require("mongoose");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const authGuard = require("../middleware/authGuard");
const authorize = require("../middleware/authorize");
const validateAppointment = require("../middleware/validateAppointment");
const {
  calculateAppointmentFee,
  getNextAppointmentStatus,
} = require("../utils/appointmentRules");

const router = express.Router();
const DOCTOR_FIELDS = "name specialization consultationFee isAvailable";

function isSlotConflict(error) {
  return (
    error.code === 11000 &&
    (error.keyPattern?.doctorId ||
      error.message?.includes("active_doctor_slot_unique"))
  );
}

function toAppointmentResponse(appointment) {
  return {
    success: true,
    appointment,
  };
}

router.post(
  "/",
  authGuard,
  authorize("patient"),
  validateAppointment,
  async (request, response, next) => {
    try {
      const { doctorId, date, timeSlot, visitType = "in-person" } = request.body;
      const doctor = await Doctor.findById(doctorId).select(
        "consultationFee isAvailable",
      );

      if (!doctor) {
        return response
          .status(400)
          .json({ success: false, message: "Doctor not found." });
      }
      if (!doctor.isAvailable) {
        return response
          .status(400)
          .json({ success: false, message: "This doctor is not currently available." });
      }

      const parsedDate = new Date(date);
      const normalizedDate = new Date(
        Date.UTC(
          parsedDate.getUTCFullYear(),
          parsedDate.getUTCMonth(),
          parsedDate.getUTCDate(),
        ),
      );
      const existingAppointment = await Appointment.findOne({
        doctorId,
        date: normalizedDate,
        timeSlot,
        status: { $ne: "cancelled" },
      });
      if (existingAppointment) {
        return response.status(409).json({
          success: false,
          message: "This doctor is already booked for the selected date and time.",
        });
      }

      const appointment = new Appointment({
        appointmentNo: `MS${Date.now()}${crypto.randomInt(10000000, 100000000)}`,
        patientId: request.user.id,
        doctorId,
        date: normalizedDate,
        timeSlot,
        visitType,
        fee: calculateAppointmentFee(doctor.consultationFee, visitType),
      });

      try {
        await appointment.save();
      } catch (error) {
        if (isSlotConflict(error)) {
          return response.status(409).json({
            success: false,
            message: "This doctor is already booked for the selected date and time.",
          });
        }
        return next(error);
      }

      await appointment.populate("doctorId", DOCTOR_FIELDS);
      return response.status(201).json(toAppointmentResponse(appointment));
    } catch (error) {
      return next(error);
    }
  },
);

router.get(
  "/my",
  authGuard,
  authorize("patient"),
  async (request, response, next) => {
    try {
      const appointments = await Appointment.find({ patientId: request.user.id })
        .populate("doctorId", "name specialization")
        .sort({ date: -1 });

      return response.status(200).json({ success: true, appointments });
    } catch (error) {
      return next(error);
    }
  },
);

router.patch(
  "/:id/cancel",
  authGuard,
  async (request, response, next) => {
    try {
      if (!mongoose.isValidObjectId(request.params.id)) {
        return response
          .status(400)
          .json({ success: false, message: "Invalid appointment ID." });
      }

      const appointment = await Appointment.findById(request.params.id);
      if (!appointment) {
        return response
          .status(404)
          .json({ success: false, message: "Appointment not found." });
      }
      if (appointment.patientId.toString() !== request.user.id) {
        return response
          .status(403)
          .json({ success: false, message: "You cannot cancel another patient's appointment." });
      }
      if (appointment.status !== "booked") {
        return response.status(400).json({
          success: false,
          message: "Only booked appointments can be cancelled.",
        });
      }

      appointment.status = "cancelled";
      await appointment.save();
      await appointment.populate("doctorId", DOCTOR_FIELDS);

      return response.status(200).json({
        ...toAppointmentResponse(appointment),
        message: "Appointment cancelled successfully.",
      });
    } catch (error) {
      return next(error);
    }
  },
);

router.patch(
  "/:id/status",
  authGuard,
  authorize("doctor"),
  async (request, response, next) => {
    try {
      if (!mongoose.isValidObjectId(request.params.id)) {
        return response
          .status(400)
          .json({ success: false, message: "Invalid appointment ID." });
      }

      const appointment = await Appointment.findById(request.params.id);
      if (!appointment) {
        return response
          .status(404)
          .json({ success: false, message: "Appointment not found." });
      }

      const nextStatus = getNextAppointmentStatus(appointment.status);
      if (!nextStatus || request.body?.status !== nextStatus) {
        return response.status(400).json({
          success: false,
          message: "The requested appointment status transition is not permitted.",
        });
      }

      appointment.status = nextStatus;
      await appointment.save();
      await appointment.populate("doctorId", DOCTOR_FIELDS);

      return response.status(200).json(toAppointmentResponse(appointment));
    } catch (error) {
      return next(error);
    }
  },
);

module.exports = router;
