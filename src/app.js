const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const gatewayRoutes = require("./routes/gateway.routes");
const tenantRoutes = require("./routes/tenant.routes");
const healthRoutes = require("./routes/health.routes");
const jobsRoutes = require("./routes/jobs.routes");
const chatRoutes = require("./routes/chat.routes");
const requestLogger = require("./middleware/requestLogger");
const validateRequest = require("./middleware/validation.middleware");
const authenticateRequest = require("./middleware/auth.middleware");
const { getMetrics } = require("./controllers/gateway.controller");

const app = express();
const frontendDir = path.join(__dirname, "..", "frontend");

// --- Global middleware ---
// Express runs these, in order, on every single request before it
// ever reaches a route handler below.
app.use(express.json({ limit: "1mb" })); // parses JSON bodies into req.body, capped at 1mb to avoid abuse
app.use(cors({ origin: true, credentials: true })); // lets browsers from other origins call this API
app.use(helmet({ contentSecurityPolicy: false })); // sets safe security-related HTTP headers
app.use(morgan("dev")); // logs each request to the console (method, path, status, timing)
app.use(requestLogger); // our own logger - attaches trace/correlation info (see observability/tracing.js)

// Serves the frontend/ folder (the gateway console UI) as static files.
app.use(express.static(frontendDir));

// Home Route
app.get("/", (req, res) => {
    res.sendFile(path.join(frontendDir, "index.html"));
});

// Note: the actual /health and /metrics routes are wired up below via
// healthRoutes (src/routes/health.routes.js -> health.controller.js),
// which reports real process data (uptime, memory, hostname). We
// don't duplicate a second /health handler here - having two health
// endpoints previously meant this file's version always won (Express
// matches routes in registration order) and silently made the real
// one unreachable, while also claiming "TLS 1.3 / AES-256" that
// nothing in this codebase actually implements.

// Basic shape validation (e.g. required fields present) for every route below.
app.use(validateRequest);

// /health and /metrics - no authentication required, so uptime
// checkers and monitoring tools can hit these freely.
app.use(healthRoutes);
app.get("/api/v1/gateway/metrics", getMetrics);

// Everything past this point requires a valid API key.
// authenticateRequest (src/middleware/auth.middleware.js) runs first
// and either lets the request through or rejects it with 401/403 -
// the actual route handler never even runs otherwise.
app.use("/api/v1/gateway", authenticateRequest, gatewayRoutes);
app.use("/chat", authenticateRequest, chatRoutes);

// tenant.routes.js applies authenticateRequest itself, per-route,
// because tenant creation needs the admin key while listing/reading
// can use different rules - see tenant.routes.js.
app.use("/tenant", tenantRoutes);
app.use("/jobs", jobsRoutes);

module.exports = app;