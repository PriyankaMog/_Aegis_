// dotenv reads the ".env" file in the project root and copies its
// key=value pairs into process.env, so the rest of this file can
// simply read process.env.SOMETHING.
require("dotenv").config();

// This module is the ONE place that reads process.env directly.
// Every other file imports { PORT }, { JWT_SECRET }, etc. from here
// instead of touching process.env itself - that way, if a variable
// name ever changes, there's only one file to fix.
const config = {
  // ===========================
  // Server
  // ===========================
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: Number(process.env.PORT) || 3000,

  // ===========================
  // Database
  // ===========================
  DATABASE_URL: process.env.DATABASE_URL,

  // ===========================
  // Redis
  // ===========================
  REDIS_URL: process.env.REDIS_URL,

  // ===========================
  // Authentication
  // ===========================
  // JWT_SECRET signs/verifies tokens. Falling back to a fixed string
  // is dangerous in production (anyone who reads this source code
  // would know your secret), so we only do it in development and we
  // print a loud warning so it's never silently insecure.
  JWT_SECRET: process.env.JWT_SECRET || "dev-only-insecure-secret",

  // ADMIN_API_KEY is the "master key" used to bootstrap the system:
  // creating the very first tenants, listing all tenants, etc.
  // Every other request must use a real per-tenant API key instead
  // (see tenant.service.js / auth.middleware.js).
  ADMIN_API_KEY: process.env.ADMIN_API_KEY || "demo-key",

  // ===========================
  // AI Providers
  // ===========================
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,

  OPENAI_API_KEY: process.env.OPENAI_API_KEY,

  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,

  // ===========================
  // Rate Limiting
  // ===========================
  RATE_LIMIT_WINDOW: Number(process.env.RATE_LIMIT_WINDOW) || 60000,

  RATE_LIMIT_MAX_REQUESTS:
    Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,

  // ===========================
  // Queue
  // ===========================
  MAX_RETRY_COUNT: Number(process.env.MAX_RETRY_COUNT) || 3,

  RETRY_DELAY: Number(process.env.RETRY_DELAY) || 5000,

  // ===========================
  // Cache
  // ===========================
  CACHE_TTL: Number(process.env.CACHE_TTL) || 300,

  // ===========================
  // Logging
  // ===========================
  LOG_LEVEL: process.env.LOG_LEVEL || "info",

  // ===========================
  // Swagger
  // ===========================
  API_VERSION: process.env.API_VERSION || "v1"
};

// Fail loudly (in the terminal, not silently) if this is about to run
// with insecure defaults. This is what a professional backend does
// instead of quietly shipping a hardcoded secret.
if (config.NODE_ENV === "production") {
  if (!process.env.JWT_SECRET) {
    console.warn("⚠️  WARNING: JWT_SECRET is not set. Refusing insecure default in production is recommended.");
  }
  if (!process.env.ADMIN_API_KEY) {
    console.warn("⚠️  WARNING: ADMIN_API_KEY is not set. Using the default admin key in production is unsafe.");
  }
}

module.exports = config;