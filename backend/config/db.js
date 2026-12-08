const path = require("node:path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config({ path: path.resolve(__dirname, "..", ".env") });

function getErrorDetails(error) {
  const causes = [];
  const pending = [error];
  const seen = new Set();

  while (pending.length > 0) {
    const current = pending.shift();
    if (!current || typeof current !== "object" || seen.has(current)) {
      continue;
    }

    seen.add(current);
    causes.push(current);
    if (current.cause) {
      pending.push(current.cause);
    }
    if (current.reason) {
      pending.push(current.reason);
    }
    if (current.errors && typeof current.errors[Symbol.iterator] === "function") {
      pending.push(...current.errors);
    }
    if (current.reason?.servers instanceof Map) {
      for (const server of current.reason.servers.values()) {
        if (server.error) {
          pending.push(server.error);
        }
      }
    }
  }

  return causes;
}

function sanitizeMessage(error) {
  let message =
    typeof error?.message === "string" ? error.message : "Unknown connection error";
  const secrets = [process.env.MONGO_URI, process.env.JWT_SECRET].filter(Boolean);
  const mongoUri = process.env.MONGO_URI;

  if (mongoUri) {
    try {
      const uri = new URL(mongoUri);
      secrets.push(uri.username, uri.password);
      if (uri.username) {
        secrets.push(decodeURIComponent(uri.username));
      }
      if (uri.password) {
        secrets.push(decodeURIComponent(uri.password));
      }
    } catch {
      // The URI may be malformed; the raw URI is still redacted below.
    }
  }

  for (const secret of new Set(secrets.filter(Boolean))) {
    message = message.split(secret).join("[REDACTED]");
  }

  return message
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, "[REDACTED_MONGODB_URI]")
    .replace(/([?&](?:username|password|passwd|pwd|authSource)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/(mongodb(?:\+srv)?:\/\/)[^:@/\s]+:[^@/\s]+@/gi, "$1[REDACTED]@");
}

function classifyConnectionError(error, details) {
  const diagnosticText = details
    .map((detail) => `${detail.name ?? ""} ${detail.code ?? ""} ${detail.message ?? ""}`)
    .join(" ");
  const errorCodes = details.map((detail) => String(detail.code ?? ""));

  if (
    !process.env.MONGO_URI ||
    /MongoParseError|Invalid scheme|Invalid connection string|URI malformed/i.test(
      diagnosticText,
    )
  ) {
    return "configuration";
  }
  if (/ENOTFOUND|EAI_AGAIN|getaddrinfo|DNS/i.test(diagnosticText)) {
    return "DNS";
  }
  if (
    errorCodes.some((code) => code === "18" || code === "8000") ||
    /authentication|auth failed|bad auth|AuthenticationFailed/i.test(diagnosticText)
  ) {
    return "authentication";
  }
  if (
    /ETIMEDOUT|ESOCKETTIMEDOUT|timed?\s*out|timeout|serverSelectionTimeout/i.test(
      diagnosticText,
    )
  ) {
    return "timeout";
  }
  if (/ServerSelection|server selection|TopologyDescription|MongoNetworkError/i.test(diagnosticText)) {
    return "server selection";
  }

  return error?.name === "Error" && !process.env.MONGO_URI
    ? "configuration"
    : "unknown";
}

async function connectDB() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is not configured");
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connection established successfully.");
    return mongoose.connection;
  } catch (error) {
    const details = getErrorDetails(error);
    const mongoError =
      details.find((detail) => detail.code !== undefined) ?? error;
    const errorName = error?.name ?? "UnknownError";
    const errorCode = mongoError?.code ?? "not available";
    const category = classifyConnectionError(error, details);

    console.error("MongoDB connection failed.", {
      name: errorName,
      code: errorCode,
      category,
      message: sanitizeMessage(error),
    });
    throw new Error("MongoDB connection failed.");
  }
}

module.exports = connectDB;
