const jwt = require("jsonwebtoken");

function authGuard(request, response, next) {
  const authorization = request.get("Authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return response
      .status(401)
      .json({ success: false, message: "Authentication token is required." });
  }

  if (!process.env.JWT_SECRET) {
    return next(new Error("JWT authentication is not configured."));
  }

  try {
    const payload = jwt.verify(match[1], process.env.JWT_SECRET);
    if (
      !payload ||
      typeof payload !== "object" ||
      typeof payload.id !== "string" ||
      !["patient", "doctor", "admin"].includes(payload.role)
    ) {
      return response
        .status(401)
        .json({ success: false, message: "Authentication token is invalid." });
    }

    request.user = { id: payload.id, role: payload.role };
    return next();
  } catch {
    return response
      .status(401)
      .json({ success: false, message: "Authentication token is invalid or expired." });
  }
}

module.exports = authGuard;
