const crypto = require("crypto");

function parseTraceparent(header) {
  if (!header || typeof header !== "string") {
    return null;
  }

  const parts = header.split("-");
  if (parts.length !== 4) {
    return null;
  }

  const [version, traceId, parentSpanId, flags] = parts;
  if (!/^[0-9a-f]{2}$/.test(version)) {
    return null;
  }

  if (!/^[0-9a-f]{32}$/.test(traceId) || !/^[0-9a-f]{16}$/.test(parentSpanId)) {
    return null;
  }

  return {
    version,
    traceId,
    parentSpanId,
    flags,
    sampled: flags === "01" || flags === "03"
  };
}

function createTraceContext(req) {
  const incoming = parseTraceparent(req.headers["traceparent"] || req.headers["Traceparent"]);
  const traceId = incoming?.traceId || crypto.randomBytes(16).toString("hex");
  const spanId = crypto.randomBytes(8).toString("hex");
  const parentSpanId = incoming?.parentSpanId || null;
  const flags = incoming?.flags || "01";

  return {
    traceId,
    spanId,
    parentSpanId,
    sampled: incoming?.sampled ?? true,
    traceFlags: flags,
    traceparent: `00-${traceId}-${spanId}-${flags}`
  };
}

module.exports = {
  parseTraceparent,
  createTraceContext
};
