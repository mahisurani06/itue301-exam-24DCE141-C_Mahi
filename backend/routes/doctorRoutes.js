const express = require("express");
const mongoose = require("mongoose");
const Doctor = require("../models/Doctor");
const authGuard = require("../middleware/authGuard");
const authorize = require("../middleware/authorize");

const router = express.Router();
const SAFE_DOCTOR_FIELDS = "_id name specialization consultationFee isAvailable";

router.get("/", async (_request, response, next) => {
  try {
    const doctors = await Doctor.find()
      .select(SAFE_DOCTOR_FIELDS)
      .sort({ name: 1 })
      .lean();

    return response.status(200).json({ success: true, doctors });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:id", authGuard, authorize("doctor"), async (request, response, next) => {
  try {
    if (!mongoose.isValidObjectId(request.params.id)) {
      return response
        .status(400)
        .json({ success: false, message: "Invalid doctor ID." });
    }

    const doctor = await Doctor.findById(request.params.id);
    if (!doctor) {
      return response
        .status(404)
        .json({ success: false, message: "Doctor not found." });
    }

    doctor.isAvailable = !doctor.isAvailable;
    await doctor.save();

    const safeDoctor = await Doctor.findById(doctor._id)
      .select(SAFE_DOCTOR_FIELDS)
      .lean();
    return response.status(200).json({ success: true, doctor: safeDoctor });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
