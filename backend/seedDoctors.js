const path = require("node:path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const Doctor = require("./models/Doctor");

dotenv.config({ path: path.resolve(__dirname, ".env") });

const doctors = [
  {
    name: "Dr. Asha Patel",
    specialization: "Cardiology",
    consultationFee: 1200,
    isAvailable: true,
  },
  {
    name: "Dr. Rohan Shah",
    specialization: "Dermatology",
    consultationFee: 800,
    isAvailable: true,
  },
  {
    name: "Dr. Meera Desai",
    specialization: "Pediatrics",
    consultationFee: 650,
    isAvailable: false,
  },
];

async function seedDoctors() {
  try {
    await connectDB();

    let insertedCount = 0;
    for (const doctor of doctors) {
      const result = await Doctor.updateOne(
        { name: doctor.name, specialization: doctor.specialization },
        { $setOnInsert: doctor },
        { upsert: true },
      );
      insertedCount += result.upsertedCount;
    }

    console.log(
      `Doctor seeding complete: ${insertedCount} added, ${doctors.length - insertedCount} already present.`,
    );
  } catch (error) {
    console.error("Doctor seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    try {
      await mongoose.disconnect();
      console.log("MongoDB connection closed.");
    } catch (error) {
      console.error("Failed to close the MongoDB connection:", error.message);
      process.exitCode = 1;
    }
  }
}

if (require.main === module) {
  seedDoctors();
}

module.exports = seedDoctors;
