const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const mongoose = require("mongoose");
mongoose.set("autoIndex", false);

const requestLogger = require("./middleware/requestLogger");
const authRoutes = require("./routes/authRoutes");
const doctorRoutes = require("./routes/doctorRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const Appointment = require("./models/Appointment");
const User = require("./models/User");
const { ALLOWED_APPOINTMENT_STATUSES } = require("./utils/appointmentRules");

const app = express();
const port = process.env.PORT || 5000;
const activeSlotStatuses = ALLOWED_APPOINTMENT_STATUSES.filter(
  (status) => status !== "cancelled",
);
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(requestLogger);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin is not allowed by CORS."));
    },
  }),
);
app.use(express.json());

app.get("/", (_request, response) => {
  response.json({ message: "MediSlot API is running" });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/doctors", doctorRoutes);
app.use("/api/v1/appointments", appointmentRoutes);

app.use((_request, response) => {
  response
    .status(404)
    .json({ success: false, message: "The requested resource was not found." });
});

app.use((error, _request, response, _next) => {
  if (response.headersSent) {
    return response.destroy();
  }

  let status = error.statusCode || error.status || 500;
  let message =
    status >= 500
      ? "An unexpected server error occurred."
      : "The request could not be processed.";
  let validationErrors;

  if (error.type === "entity.parse.failed") {
    status = 400;
    message = "Request body contains invalid JSON.";
  } else if (error.name === "ValidationError") {
    status = 400;
    message = "Request validation failed.";
    validationErrors = Object.values(error.errors ?? {}).map(
      ({ path, message: validationMessage }) => ({
        field: path,
        message:
          path === "password" ? "Password is invalid." : validationMessage,
      }),
    );
  } else if (error.name === "CastError") {
    status = 400;
    message = "A request value is invalid.";
  } else if (error.code === 11000) {
    status = 409;
    message = "A record with the supplied unique value already exists.";
  }

  if (status >= 500) {
    console.error("Request failed due to a server error.");
  }

  const payload = { success: false, message };
  if (validationErrors) {
    payload.errors = validationErrors;
  }
  return response.status(status).json(payload);
});

async function startServer() {
  try {
    await connectDB();
    await ensureIndexes();
    app.listen(port, () => {
      console.log(`MediSlot API listening on port ${port}`);
    });
  } catch {
    console.error(
      "Server startup aborted because database initialization failed. The API server was not started.",
    );
    process.exitCode = 1;
  }
}

async function ensureIndexes() {
  const database = mongoose.connection.db;
  const hasAppointmentCollection = await database
    .listCollections({ name: "appointments" }, { nameOnly: true })
    .hasNext();

  if (!hasAppointmentCollection) {
    await Appointment.createCollection();
  }

  const collection = database.collection("appointments");
  const indexes = await collection.indexes();
  const slotKeys = { doctorId: 1, date: 1, timeSlot: 1 };
  const expectedStatuses = [...activeSlotStatuses].sort();
  const existingSlotIndexes = indexes.filter(
    (index) => JSON.stringify(index.key) === JSON.stringify(slotKeys),
  );

  for (const index of existingSlotIndexes) {
    const activeStatuses = index.partialFilterExpression?.status?.$in;
    const isExpectedIndex =
      index.name === "active_doctor_slot_unique" &&
      index.unique === true &&
      Array.isArray(activeStatuses) &&
      JSON.stringify([...activeStatuses].sort()) ===
        JSON.stringify(expectedStatuses);

    if (!isExpectedIndex) {
      await collection.dropIndex(index.name);
    }
  }

  await Promise.all([Appointment.createIndexes(), User.createIndexes()]);
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer, ensureIndexes };
