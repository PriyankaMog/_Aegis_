const crypto = require("crypto");
const { createTraceContext } = require("../observability/tracing");

module.exports = function requestLogger(req, res, next) {
  const start = Date.now();

  const correlationId =
    req.headers["x-correlation-id"] || crypto.randomUUID();

  const trace = createTraceContext(req);

  req.correlationId = correlationId;
  req.trace = trace;
  req.traceparent = trace.traceparent;

  const tenantId =
    req.headers["x-tenant-id"] || "anonymous";

  res.on("finish", () => {
    const duration = Date.now() - start;

    console.log(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        correlationId,
        traceId: trace.traceId,
        spanId: trace.spanId,
        parentSpanId: trace.parentSpanId,
        tenantId,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: duration,
        ip: req.ip,
        userAgent: req.get("user-agent")
      })
    );
  });

  next();
};