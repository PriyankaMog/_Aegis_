const express = require("express");

const {
  createTenant,
  listTenants,
  getTenant,
  updateTenant,
  deleteTenant
} = require("../controllers/tenant.controller");

const authenticateRequest = require("../middleware/auth.middleware");
const requestLogger = require("../middleware/requestLogger");

const router = express.Router();

/*
 * POST /tenant
 * Create a new tenant
 */
router.post(
  "/",
  requestLogger,
  authenticateRequest,
  createTenant
);

/*
 * GET /tenant
 * List all tenants
 */
router.get(
  "/",
  requestLogger,
  authenticateRequest,
  listTenants
);

/*
 * GET /tenant/:id
 * Get tenant details
 */
router.get(
  "/:id",
  requestLogger,
  authenticateRequest,
  getTenant
);

/*
 * PUT /tenant/:id
 * Update tenant
 */
router.put(
  "/:id",
  requestLogger,
  authenticateRequest,
  updateTenant
);

/*
 * DELETE /tenant/:id
 * Delete tenant
 */
router.delete(
  "/:id",
  requestLogger,
  authenticateRequest,
  deleteTenant
);

module.exports = router;