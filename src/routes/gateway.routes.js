const express = require("express");

const {
  invokeGateway,
  getMetrics
} = require("../controllers/gateway.controller");

const authenticateRequest = require("../middleware/auth.middleware");
const validateRequest = require("../middleware/validation.middleware");
const requestLogger = require("../middleware/requestLogger");

const router = express.Router();

/*
 * POST /api/v1/gateway/invoke
 * Main AI Gateway Endpoint
 */
router.post(
  "/invoke",
  requestLogger,
  authenticateRequest,
  validateRequest,
  invokeGateway
);

/*
 * GET /api/v1/gateway/metrics
 * Gateway Metrics
 */
router.get(
  "/metrics",
  requestLogger,
  getMetrics
);

/*
 * GET /api/v1/gateway
 * Gateway Information
 */
router.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    service: "Aegis AI Gateway",
    version: "1.0.0",
    description: "Multi-tenant AI Gateway with intelligent routing, caching, rate limiting, queue management and provider failover."
  });
});

module.exports = router;