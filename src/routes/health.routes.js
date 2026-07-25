const express = require("express");

const {
  getHealth,
  getMetricsEndpoint
} = require("../controllers/health.controller");

const requestLogger = require("../middleware/requestLogger");

const router = express.Router();

/*
 * GET /health
 * Health Check
 */
router.get(
  "/health",
  requestLogger,
  getHealth
);

/*
 * GET /metrics
 * Application Metrics
 */
router.get(
  "/metrics",
  requestLogger,
  getMetricsEndpoint
);

/*
 * GET /
 * API Information
 */
router.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    service: "Aegis AI Gateway",
    version: "1.0.0",
    status: "Running"
  });
});

module.exports = router;