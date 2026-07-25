const crypto = require('crypto');
const redis = require('redis');
const queueService = require('../services/queue.service');
const tenantService = require('../services/tenant/tenant.service');
const routerService = require('../ai/router.service');
const { invokeProvider } = require('../ai/providers');
const env = require('../config/env');
const { createTraceContext } = require('../observability/tracing');

// --- In-memory state ---
// These live in server RAM only (they reset on every restart/deploy).
// That's fine for rate limiting/idempotency (short-lived by nature),
// but note that requestLogStore/metrics will NOT survive a restart -
// for a real production deployment you'd move these to Redis/Postgres.


const rateLimitBuckets = new Map();
const idempotencyStore = new Map();
const requestLogStore = [];
let redisClient = null;

async function getRedisClient() {
  if (redisClient && redisClient.connected) {
    return redisClient;
  }

  if (process.env.REDIS_ENABLED !== 'true') {
    redisClient = { connected: false };
    return redisClient;
  }

  try {
    const client = redis.createClient({
      url: env.redisUrl || process.env.REDIS_URL || 'redis://127.0.0.1:6379',
      socket: { connectTimeout: 300 }
    });
    client.on('error', () => undefined);

    await Promise.race([
      client.connect(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('redis-connect-timeout')), 300))
    ]);

    redisClient = client;
    return redisClient;
  } catch (error) {
    redisClient = { connected: false };
    return redisClient;
  }
}

function getTenantBucket(tenantId) {
  if (!rateLimitBuckets.has(tenantId)) {
    rateLimitBuckets.set(tenantId, { tokens: 1, lastRefill: Date.now() });
  }

  return rateLimitBuckets.get(tenantId);
}

async function consumeRateLimit(tenantId) {
  const bucket = getTenantBucket(tenantId);
  const now = Date.now();
  const elapsed = (now - bucket.lastRefill) / 1000;
  const refill = Math.floor(elapsed * 0.2);

  if (refill > 0) {
    bucket.tokens = Math.min(1, bucket.tokens + refill);
    bucket.lastRefill = now;
  }

  if (bucket.tokens <= 0) {
    return false;
  }

  bucket.tokens -= 1;

  try {
    const client = await getRedisClient();
    if (client && client.connected) {
      const key = `aegis:tenant:${tenantId}`;
      const current = await client.incr(key);
      if (current === 1) {
        await client.expire(key, 60);
      }
      return current <= 3;
    }
  } catch (error) {
    // Fall back to in-memory behavior when Redis is unavailable.
  }

  return true;
}

// buildRoute() just asks router.service.js "which provider should
// handle this prompt?" - it doesn't call anything itself.
function buildRoute(prompt, forcedProvider) {
  const route = routerService.route(prompt, forcedProvider);
  return { provider: route.provider, mode: 'fast', reason: route.reason };
}

/**
 * resolveProviderResponse()
 * --------------------------
 * This is the piece that used to just return a hardcoded sentence
 * like "Handled via openai with fast path" without ever contacting
 * an AI provider. Now it actually calls providers.js, which either:
 *   - makes a real API call (if an API key is configured), or
 *   - returns an honestly-labeled mock (if it isn't)
 *
 * `forceFail` (from the request body) is a testing hook that lets a
 * caller deliberately simulate "the chosen provider is down" without
 * needing to actually break a real API - useful for demoing the
 * fallback-to-local behavior on stage/in a demo.
 */
async function resolveProviderResponse(route, prompt, forceFail) {
  if (forceFail) {
    return {
      provider: 'local',
      mode: 'mock',
      text: `Handled via local fallback after ${route.provider} failure.`,
      fallbackUsed: true
    };
  }

  try {
    const { text, mode } = await invokeProvider(route.provider, prompt);
    return { provider: route.provider, mode, text, fallbackUsed: false };
  } catch (error) {
    // The chosen provider errored out for real (bad key, timeout,
    // provider outage, etc). Don't fail the whole request - degrade
    // gracefully to the local fallback, same behavior a real gateway
    // (like Cloudflare AI Gateway or LiteLLM) gives you.
    console.error(`Provider "${route.provider}" failed, falling back to local:`, error.message);
    return {
      provider: 'local',
      mode: 'mock',
      text: `Handled via local fallback after ${route.provider} failure.`,
      fallbackUsed: true
    };
  }
}

function buildResponse(req, route, providerResult, queued) {
  const trace = req.trace || createTraceContext(req);
  return {
    success: true,
    tenantId: req.headers['x-tenant-id'] || 'anonymous',
    correlationId: req.headers['x-correlation-id'] || crypto.randomUUID(),
    trace: {
      traceId: trace.traceId,
      spanId: trace.spanId,
      parentSpanId: trace.parentSpanId,
      traceparent: trace.traceparent
    },
    route: { ...route, fallbackUsed: providerResult.fallbackUsed },
    message: 'Request routed successfully through Aegis gateway',
    response: {
      provider: providerResult.provider,
      // "live"  = a real AI API answered this
      // "mock"  = no API key configured / forced failure, honestly labeled
      mode: providerResult.mode,
      model: `${providerResult.provider}-default`,
      text: providerResult.text
    },
    queue: {
      queued,
      depth: queueService.getDepth()
    }
  };
}

exports.invokeGateway = async (req, res) => {
  const tenantId = req.headers['x-tenant-id'] || 'anonymous';
  const correlationId = req.headers['x-correlation-id'] || crypto.randomUUID();
  const body = req.body || {};
  const idempotencyKey = body.idempotencyKey || correlationId;

  // Note: auth.middleware.js already verified the API key for this
  // tenant before this handler ever runs. This second check just
  // re-confirms the tenant is still active and bumps its usage
  // counters right before we actually do the work below.
  try {
    await tenantService.ensureTenant(tenantId);
    await tenantService.validateTenant(tenantId);
  } catch (error) {
    return res.status(404).json({ success: false, error: error.message, tenantId, correlationId, trace: req.trace ? { traceId: req.trace.traceId, spanId: req.trace.spanId, parentSpanId: req.trace.parentSpanId } : null });
  }

  if (idempotencyStore.has(idempotencyKey)) {
    return res.status(200).json({
      success: true,
      duplicate: true,
      ...idempotencyStore.get(idempotencyKey)
    });
  }

  const rateAllowed = await consumeRateLimit(tenantId);
  if (!rateAllowed) {
    return res.status(429).json({
      success: false,
      error: 'Rate limit exceeded for tenant',
      tenantId,
      correlationId,
      trace: req.trace ? { traceId: req.trace.traceId, spanId: req.trace.spanId, parentSpanId: req.trace.parentSpanId } : null
    });
  }

  try {
    // 1. Decide which provider *should* handle this (routing decision).
    const route = buildRoute(body.prompt || '', body.provider);

    // 2. Actually get a response - real API call if a key is
    //    configured, otherwise a clearly-labeled mock. This also
    //    handles falling back to "local" if the call fails.
    const providerResult = await resolveProviderResponse(route, body.prompt || '', Boolean(body.forceFail));

    const queued = Boolean(body.enqueue);
    const responsePayload = buildResponse(req, route, providerResult, queued);

    if (queued) {
      queueService.enqueue({
        ...body,
        tenantId,
        correlationId,
        idempotencyKey
      });
      responsePayload.queue.queued = true;
      responsePayload.message = 'Request accepted into the Aegis queue';
    }

    requestLogStore.push({
      tenantId,
      correlationId,
      provider: responsePayload.response.provider,
      promptHash: crypto.createHash('sha256').update(String(body.prompt || '')).digest('hex')
    });

    idempotencyStore.set(idempotencyKey, responsePayload);
    return res.status(200).json(responsePayload);
  } catch (error) {
    console.error('Gateway invocation failed:', error);
    return res.status(500).json({ success: false, error: 'Gateway invocation failed', trace: req.trace ? { traceId: req.trace.traceId, spanId: req.trace.spanId, parentSpanId: req.trace.parentSpanId } : null });
  }
};

exports.getMetrics = (req, res) => {
  res.status(200).json({
    success: true,
    metrics: {
      totalRequests: requestLogStore.length,
      activeTenants: new Set(requestLogStore.map((entry) => entry.tenantId)).size,
      providers: requestLogStore.reduce((acc, entry) => {
        acc[entry.provider] = (acc[entry.provider] || 0) + 1;
        return acc;
      }, {}),
      queueDepth: queueService.getDepth()
    }
  });
};
