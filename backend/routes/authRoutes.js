const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const router = express.Router();
const SAFE_USER_FIELDS = ["_id", "name", "email", "phone", "role"];

function toSafeUser(user) {
  return SAFE_USER_FIELDS.reduce((safeUser, field) => {
    if (user[field] !== undefined) {
      safeUser[field === "_id" ? "id" : field] = user[field];
    }
    return safeUser;
  }, {});
}

function issueToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT authentication is not configured.");
  }

  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" },
  );
}

router.post("/register", async (request, response, next) => {
  try {
    const { name, email, password, phone } = request.body ?? {};
    const user = new User({
      name,
      email: typeof email === "string" ? email.trim().toLowerCase() : email,
      password:
        typeof password === "string"
          ? await bcrypt.hash(password, 12)
          : password,
      phone,
      role: "patient",
    });

    await user.save();

    return response.status(201).json({
      success: true,
      user: toSafeUser(user),
    });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) {
      return response
        .status(409)
        .json({ success: false, message: "An account with this email already exists." });
    }
    return next(error);
  }
});

router.post("/login", async (request, response, next) => {
  try {
    const { email, password } = request.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      return response
        .status(401)
        .json({ success: false, message: "Invalid email or password." });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
      "+password",
    );
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return response
        .status(401)
        .json({ success: false, message: "Invalid email or password." });
    }

    return response.status(200).json({
      success: true,
      token: issueToken(user),
      user: toSafeUser(user),
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
