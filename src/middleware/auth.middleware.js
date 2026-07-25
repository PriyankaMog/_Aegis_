const crypto = require("crypto");
const env = require("../config/env");
const tenantService = require("../services/tenant/tenant.service");

/**
 * safeKeysMatch()
 * ----------------
 * A normal `a === b` string comparison leaks tiny timing differences
 * (it returns false the instant it finds a mismatched character), which
 * an attacker can theoretically use to guess a secret one character at
 * a time ("timing attack"). crypto.timingSafeEqual() always takes the
 * same amount of time regardless of where the strings differ, so we
 * use it for anything security-sensitive like API keys.
 */
function safeKeysMatch(a, b) {
  const bufferA = Buffer.from(String(a));
  const bufferB = Buffer.from(String(b));

  // timingSafeEqual throws if the two buffers are different lengths,
  // so we check that first (this length check does leak a tiny bit of
  // timing info, but only about length, never about the actual content).
  if (bufferA.length !== bufferB.length) {
    return false;
  }

  return crypto.timingSafeEqual(bufferA, bufferB);
}

/**
 * authenticateRequest()
 * ----------------------
 * This is Express middleware: it runs before the "real" route handler
 * and either calls next() to let the request continue, or sends back
 * an error response and stops the request right here.
 *
 * Two ways a request can be authenticated:
 *   1. Admin key  - matches env.ADMIN_API_KEY. Used to bootstrap the
 *      system (e.g. creating the first tenants). Treated as a
 *      superuser: it can act as any tenant.
 *   2. Tenant key - a per-tenant secret that was handed back once when
 *      that tenant was created (see tenant.service.js -> createTenant).
 *      The request must supply BOTH the correct x-tenant-id AND the
 *      exact API key that belongs to that tenant.
 *
 * Previously this function only checked that *some* x-api-key header
 * was present, and it auto-created a tenant record for any
 * x-tenant-id sent in - meaning any string in either header would let
 * a request through. That defeated the purpose of "multi-tenant
 * authentication". This version actually verifies the key.
 */
async function authenticateRequest(req, res, next) {
  try {
    // Step 1: read the API key from either header style.
    const apiKey =
      req.headers["x-api-key"] ||
      req.headers.authorization?.replace("Bearer ", "");

    if (!apiKey) {
      return res.status(401).json({
        success: false,
        error: "Missing API Key"
      });
    }

    const tenantId = req.headers["x-tenant-id"] || null;

    // Step 2: is this the master/admin key? If so, skip per-tenant
    // key matching entirely - this is how you're allowed to create
    // the first tenant, list all tenants, or act during local testing.
    const isAdmin = safeKeysMatch(apiKey, env.ADMIN_API_KEY);

    if (isAdmin) {
      // Admin requests are still allowed to target a specific tenant
      // (e.g. for testing /gateway/invoke), auto-provisioning it if
      // it doesn't exist yet - but ONLY under the admin key, never
      // under an arbitrary/unknown key like before.
      const effectiveTenantId = tenantId || "anonymous";
      await tenantService.ensureTenant(effectiveTenantId);

      req.auth = {
        tenantId: effectiveTenantId,
        apiKey,
        isAdmin: true,
        correlationId: req.headers["x-correlation-id"] || crypto.randomUUID()
      };

      return next();
    }

    // Step 3: not the admin key, so it MUST be a real tenant's key.
    // That means a tenant ID is required, and that tenant must
    // already exist (we do NOT auto-create tenants for unknown keys).
    if (!tenantId) {
      return res.status(401).json({
        success: false,
        error: "Missing x-tenant-id header"
      });
    }

    const tenant = await tenantService.getTenant(tenantId);

    if (!tenant) {
      return res.status(401).json({
        success: false,
        error: "Invalid tenant"
      });
    }

    // Step 4: the actual security check - does the supplied key match
    // the key that was generated for this tenant when it was created?
    if (!safeKeysMatch(apiKey, tenant.apiKey)) {
      return res.status(401).json({
        success: false,
        error: "Invalid API key"
      });
    }

    // Step 5: key is valid - confirm the tenant is still active (not
    // suspended) and bump its usage counters.
    try {
      await tenantService.validateTenant(tenantId);
    } catch (error) {
      return res.status(403).json({
        success: false,
        error: error.message
      });
    }

    req.auth = {
      tenantId,
      apiKey,
      isAdmin: false,
      correlationId: req.headers["x-correlation-id"] || crypto.randomUUID()
    };

    next();
  } catch (error) {
    console.error("Authentication Error:", error);

    return res.status(500).json({
      success: false,
      error: "Authentication failed"
    });
  }
}

module.exports = authenticateRequest;
