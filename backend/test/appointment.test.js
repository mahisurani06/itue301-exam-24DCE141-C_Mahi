process.env.JWT_SECRET = "medi-slot-test-secret";

const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { app } = require("../server");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const User = require("../models/User");

const patientId = new mongoose.Types.ObjectId().toString();
const doctorId = new mongoose.Types.ObjectId().toString();
const appointmentDate = "2099-04-15";
let server;
let baseUrl;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

function replace(t, target, property, replacement) {
  const original = target[property];
  target[property] = replacement;
  t.after(() => {
    target[property] = original;
  });
}

function token(role = "patient", id = patientId) {
  return jwt.sign({ id, role }, process.env.JWT_SECRET);
}

async function send(path, { method = "POST", role = "patient", body } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token(role)}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

function appointmentRecord(overrides = {}) {
  const appointment = new Appointment({
    appointmentNo: "MS123456789012312345678",
    patientId,
    doctorId,
    date: new Date(`${appointmentDate}T00:00:00.000Z`),
    timeSlot: "09:00",
    fee: 1000,
    ...overrides,
  });
  appointment.$isNew = false;
  return appointment;
}

function setupBookingMocks(t, { doctor, appointments = [] }) {
  replace(t, Doctor, "findById", () => ({
    select: async () => doctor,
  }));
  replace(t, Appointment, "findOne", async (filter) => {
    assert.deepEqual(filter.status, { $ne: "cancelled" });
    return appointments.find(
      (appointment) =>
        appointment.doctorId.toString() === filter.doctorId.toString() &&
        appointment.date.getTime() === filter.date.getTime() &&
        appointment.timeSlot === filter.timeSlot &&
        appointment.status !== "cancelled",
    ) ?? null;
  });
  replace(t, Appointment, "findById", async (id) =>
    appointments.find((appointment) => appointment._id.toString() === id) ?? null,
  );
  replace(t, Appointment.prototype, "populate", async function populate() {
    return this;
  });
  replace(t, Appointment.prototype, "save", async function save() {
    await this.validate();

    const duplicate = appointments.find(
      (appointment) =>
        appointment._id.toString() !== this._id.toString() &&
        appointment.doctorId.toString() === this.doctorId.toString() &&
        appointment.date.getTime() === this.date.getTime() &&
        appointment.timeSlot === this.timeSlot &&
        appointment.status !== "cancelled" &&
        this.status !== "cancelled",
    );
    if (duplicate) {
      throw Object.assign(new Error("Duplicate appointment slot."), {
        code: 11000,
        keyPattern: { doctorId: 1, date: 1, timeSlot: 1 },
      });
    }

    const existingIndex = appointments.findIndex(
      (appointment) => appointment._id.toString() === this._id.toString(),
    );
    if (existingIndex < 0) {
      appointments.push(this);
    } else {
      appointments[existingIndex] = this;
    }
    this.$isNew = false;
    return this;
  });
  return appointments;
}

function bookingBody(overrides = {}) {
  return {
    doctorId,
    date: appointmentDate,
    timeSlot: "09:00",
    visitType: "in-person",
    ...overrides,
  };
}

test("schemas keep timestamps and the unique slot index covers every non-cancelled status", () => {
  assert.equal(User.schema.options.timestamps, true);
  assert.equal(Doctor.schema.options.timestamps, true);
  assert.equal(Appointment.schema.options.timestamps, true);

  const slotIndex = Appointment.schema.indexes().find(
    ([keys]) =>
      keys.doctorId === 1 && keys.date === 1 && keys.timeSlot === 1,
  );
  assert.deepEqual(slotIndex[1].partialFilterExpression.status.$in, [
    "booked",
    "checked-in",
    "in-consultation",
    "completed",
  ]);
  assert.ok(
    Appointment.schema
      .indexes()
      .some(([keys]) => keys.patientId === 1 && keys.date === -1),
  );
});

test("missing and unavailable doctors return 400", async (t) => {
  setupBookingMocks(t, { doctor: null });
  const missing = await send("/api/v1/appointments", {
    body: bookingBody(),
  });
  assert.equal(missing.status, 400);

  Doctor.findById = () => ({
    select: async () => ({ isAvailable: false, consultationFee: 1000 }),
  });
  const unavailable = await send("/api/v1/appointments", {
    body: bookingBody(),
  });
  assert.equal(unavailable.status, 400);
});

test("duplicate slots return 409, including completed appointments", async (t) => {
  setupBookingMocks(t, {
    doctor: { isAvailable: true, consultationFee: 1000 },
    appointments: [appointmentRecord({ status: "completed" })],
  });

  const result = await send("/api/v1/appointments", {
    body: bookingBody(),
  });
  assert.equal(result.status, 409);
});

test("booking ignores a client fee and normalizes its date to UTC midnight", async (t) => {
  const appointments = setupBookingMocks(t, {
    doctor: { isAvailable: true, consultationFee: 1250 },
  });

  const result = await send("/api/v1/appointments", {
    body: bookingBody({
      date: `${appointmentDate}T17:35:00-05:00`,
      fee: 1,
    }),
  });

  assert.equal(result.status, 201);
  assert.equal(result.body.appointment.fee, 1250);
  assert.equal(result.body.appointment.date, "2099-04-15T00:00:00.000Z");
  assert.equal(appointments[0].fee, 1250);
  assert.match(result.body.appointment.appointmentNo, /^MS\d{21}$/);
});

test("video appointments use 80 percent of the consultation fee rounded to rupees", async (t) => {
  setupBookingMocks(t, {
    doctor: { isAvailable: true, consultationFee: 1001 },
  });

  const result = await send("/api/v1/appointments", {
    body: bookingBody({ visitType: "video", fee: 9999 }),
  });

  assert.equal(result.status, 201);
  assert.equal(result.body.appointment.fee, 801);
});

test("a cancelled appointment releases its slot for booking", async (t) => {
  const appointments = setupBookingMocks(t, {
    doctor: { isAvailable: true, consultationFee: 1000 },
    appointments: [appointmentRecord({ status: "cancelled" })],
  });

  const result = await send("/api/v1/appointments", {
    body: bookingBody(),
  });

  assert.equal(result.status, 201);
  assert.equal(appointments.length, 2);
});

test("cancellation is rejected unless the appointment is booked", async (t) => {
  const appointment = appointmentRecord({ status: "checked-in" });
  setupBookingMocks(t, { doctor: null, appointments: [appointment] });

  const result = await send(
    `/api/v1/appointments/${appointment._id}/cancel`,
    { method: "PATCH" },
  );

  assert.equal(result.status, 400);
});

test("status updates reject skipped transitions and accept the next step", async (t) => {
  const appointment = appointmentRecord({ status: "booked" });
  setupBookingMocks(t, { doctor: null, appointments: [appointment] });

  const forbidden = await send(
    `/api/v1/appointments/${appointment._id}/status`,
    { method: "PATCH", role: "patient", body: { status: "checked-in" } },
  );
  assert.equal(forbidden.status, 403);

  const skipped = await send(
    `/api/v1/appointments/${appointment._id}/status`,
    { method: "PATCH", role: "doctor", body: { status: "in-consultation" } },
  );
  assert.equal(skipped.status, 400);

  const accepted = await send(
    `/api/v1/appointments/${appointment._id}/status`,
    { method: "PATCH", role: "doctor", body: { status: "checked-in" } },
  );
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.appointment.status, "checked-in");
});

test("my appointments filter by the authenticated patient and select limited doctor fields", async (t) => {
  const appointment = appointmentRecord();
  let filter;
  let populate;
  let sort;
  replace(t, Appointment, "find", (query) => {
    filter = query;
    return {
      populate(path, fields) {
        populate = { path, fields };
        return {
          sort(value) {
            sort = value;
            return Promise.resolve([appointment]);
          },
        };
      },
    };
  });

  const result = await send("/api/v1/appointments/my", { method: "GET" });

  assert.equal(result.status, 200);
  assert.deepEqual(filter, { patientId });
  assert.deepEqual(populate, { path: "doctorId", fields: "name specialization" });
  assert.deepEqual(sort, { date: -1 });

  const forbidden = await send("/api/v1/appointments/my", {
    method: "GET",
    role: "doctor",
  });
  assert.equal(forbidden.status, 403);
});

test("global database errors return safe validation, duplicate-key, and cast responses", async (t) => {
  const invalidUser = new User({});
  const validationError = await invalidUser.validate().then(
    () => assert.fail("Expected user validation to fail."),
    (error) => error,
  );
  const errors = [
    [validationError, 400],
    [Object.assign(new Error("private database detail"), { code: 11000 }), 409],
    [new mongoose.Error.CastError("ObjectId", "private-value", "doctorId"), 400],
  ];
  let currentError;
  replace(t, Doctor, "findById", () => ({
    select: async () => {
      throw currentError;
    },
  }));

  for (const [error, status] of errors) {
    currentError = error;

    const result = await send("/api/v1/appointments", {
      body: bookingBody(),
    });

    assert.equal(result.status, status);
    assert.equal(JSON.stringify(result.body).includes("private"), false);
    if (error.name === "ValidationError") {
      assert.ok(Array.isArray(result.body.errors));
      assert.ok(result.body.errors.length > 0);
    }
  }
});
