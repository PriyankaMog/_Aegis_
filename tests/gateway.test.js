const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');

let server;
let port;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('tenant endpoints create and list tenants', async () => {
  const created = await fetch(`http://127.0.0.1:${port}/tenant`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': 'demo-key' },
    body: JSON.stringify({ name: 'Acme Corp', plan: 'gold' })
  });

  assert.equal(created.status, 201);
  const createdBody = await created.json();
  assert.equal(createdBody.success, true);
  assert.equal(createdBody.tenant.plan, 'gold');

  const listed = await fetch(`http://127.0.0.1:${port}/tenant`, {
    headers: { 'x-api-key': 'demo-key' }
  });
  assert.equal(listed.status, 200);
  const listedBody = await listed.json();
  assert.ok(listedBody.tenants.length >= 1);
});

test('gateway returns a routed response for a valid tenant request', async () => {
  const response = await fetch(`http://127.0.0.1:${port}/api/v1/gateway/invoke`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-tenant-id': 'tenant-alpha',
      'x-correlation-id': 'corr-test-1',
      'x-api-key': 'demo-key'
    },
    body: JSON.stringify({ prompt: 'Summarize the launch plan.', idempotencyKey: 'req-1' })
  });

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.tenantId, 'tenant-alpha');
  assert.ok(body.route.provider);
});

test('gateway rejects requests that exceed the tenant rate limit', async () => {
  const first = await fetch(`http://127.0.0.1:${port}/api/v1/gateway/invoke`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-tenant-id': 'tenant-beta',
      'x-correlation-id': 'corr-test-2',
      'x-api-key': 'demo-key'
    },
    body: JSON.stringify({ prompt: 'First request.', idempotencyKey: 'limit-1' })
  });
  assert.equal(first.status, 200);

  const second = await fetch(`http://127.0.0.1:${port}/api/v1/gateway/invoke`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-tenant-id': 'tenant-beta',
      'x-correlation-id': 'corr-test-3',
      'x-api-key': 'demo-key'
    },
    body: JSON.stringify({ prompt: 'Second request.', idempotencyKey: 'limit-2' })
  });

  assert.equal(second.status, 429);
});

test('gateway propagates trace context and exposes observability metadata', async () => {
  const response = await fetch(`http://127.0.0.1:${port}/api/v1/gateway/invoke`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-tenant-id': 'tenant-epsilon',
      'x-correlation-id': 'corr-test-6',
      'x-api-key': 'demo-key',
      'traceparent': '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b2-01'
    },
    body: JSON.stringify({ prompt: 'Trace this request.', idempotencyKey: 'trace-1' })
  });

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.trace.traceId, '4bf92f3577b34da6a3ce929d0e0e4736');
  assert.ok(body.trace.spanId);
  assert.equal(body.trace.parentSpanId, '00f067aa0ba902b2');
});

test('gateway falls back to local provider when a provider is forced to fail', async () => {
  const response = await fetch(`http://127.0.0.1:${port}/api/v1/gateway/invoke`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-tenant-id': 'tenant-gamma',
      'x-correlation-id': 'corr-test-4',
      'x-api-key': 'demo-key'
    },
    body: JSON.stringify({ prompt: 'Debug this service.', provider: 'anthropic', forceFail: true, idempotencyKey: 'fallback-1' })
  });

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.route.fallbackUsed, true);
  assert.equal(body.response.provider, 'local');
});

test('gateway metrics expose queue depth for queued traffic', async () => {
  const response = await fetch(`http://127.0.0.1:${port}/api/v1/gateway/invoke`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-tenant-id': 'tenant-delta',
      'x-correlation-id': 'corr-test-5',
      'x-api-key': 'demo-key'
    },
    body: JSON.stringify({ prompt: 'Queue this request.', enqueue: true, idempotencyKey: 'queue-1' })
  });

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.queue.queued, true);

  const metricsResponse = await fetch(`http://127.0.0.1:${port}/api/v1/gateway/metrics`);
  assert.equal(metricsResponse.status, 200);
  const metrics = await metricsResponse.json();
  assert.ok(typeof metrics.metrics.queueDepth === 'number');
});
