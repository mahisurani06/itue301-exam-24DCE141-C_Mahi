const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    phone: {
      type: String,
      match: /^\d{10}$/,
    },
    role: {
      type: String,
      enum: ["patient", "doctor", "admin"],
      default: "patient",
    },
  },
  { timestamps: true },
);

function removePassword(_document, result) {
  delete result.password;
  return result;
}

userSchema.set("toJSON", { transform: removePassword });
userSchema.set("toObject", { transform: removePassword });

module.exports = mongoose.models.User || mongoose.model("User", userSchema);
