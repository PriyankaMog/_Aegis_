# 🚀 Aegis AI Gateway

## Overview

Aegis is a production-ready backend prototype for a **Multi-Tenant AI Gateway** that intelligently routes AI requests to different providers while supporting authentication, rate limiting, queue management, caching, monitoring, and tenant isolation.

---

# Features

- Multi-Tenant Architecture
- AI Provider Routing
- API Key Authentication
- Tenant Isolation
- Intelligent Request Routing
- Predictive Rate Limiting
- Request Queue
- Retry Service
- Health Monitoring
- Metrics API
- Trace Propagation with correlation IDs
- Security posture guidance for TLS 1.3 and AES-256
- Prisma Integration
- Redis Ready
- OpenAPI Documentation
- Automated Tests

---

# Tech Stack

- Node.js
- Express.js
- Prisma ORM
- PostgreSQL
- Redis
- JWT
- REST API
- OpenAPI
- Nodemon

---
##########



                   CLIENT (Frontend )
                           │
                           ▼
                  Express Server (server.js)
                           │
                           ▼
                        Routes
          (/tenant, /gateway, /health)
                           │
                           ▼
          Authentication Middleware
       (Checks Tenant ID & API Key)
                           │
                           ▼
                     Controllers
      (Receives request & calls services)
                           │
                           ▼
                       Services
   ┌──────────────────┬─────────────────────┐
   │                  │                     │
   ▼                  ▼                     ▼
Tenant Service   Router Service      Logging & Tracing
   │                  │                     │
   │                  ▼                     │
   │          Select AI Provider            │
   │      (OpenAI/Gemini/Anthropic/Local)   │
   │                                        │
   ▼                                        ▼
PostgreSQL Database                  Logs & Trace IDs
     (Prisma ORM)
                           │
                           ▼
                     Response to Client


                     

# Project Structure

```
aegis/
│
├── docs/
├── prisma/
├── src/
│   ├── ai/
│   ├── config/
│   ├── controllers/
│   ├── database/
│   ├── middleware/
│   ├── routes/
│   ├── services/
│   ├── workers/
│   ├── app.js
│   └── server.js
│
├── tests/
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

# Installation

```bash
git clone <repository-url>

cd aegis

npm install
```

---

# Run

```bash
npm run dev
```

Then open your browser to:

```text
http://localhost:3000
```

This serves the built-in gateway console UI from the same backend process.

Production

```bash
npm start
```

---

# Run Tests

```bash
npm test
```

---

# API Endpoints

## Gateway

POST /api/v1/gateway/invoke

GET /api/v1/gateway/metrics

---

## Tenant

POST /tenant

GET /tenant

---

## Health

GET /health

GET /metrics

---

## Jobs

POST /jobs

GET /jobs/:id

---

# Authentication

Every protected request requires

```
x-api-key
```

or

```
Authorization: Bearer <token>
```

---

# AI Providers

Supported providers

- Gemini
- OpenAI
- Anthropic
- Local Fallback

---

# Request Flow

Client

↓

Authentication

↓

Validation

↓

Tenant Verification

↓

Rate Limiting

↓

AI Provider Routing

↓

Queue (Optional)

↓

Response

---

# Testing

The project contains automated tests for

- Tenant APIs
- Gateway Routing
- Rate Limiting
- Metrics
- Queue
- Provider Fallback

---

# Security and Observability Notes

- All network traffic should be served over TLS 1.3 in production.
- Sensitive prompt and response data should be encrypted at rest with AES-256-compatible controls.
- Every request is logged with a correlation ID and trace context.
- The full PRD and traceability matrix are available in [docs/prd.md](docs/prd.md).

# Future Improvements

- Kubernetes Deployment
- Prometheus Metrics
- Grafana Dashboard
- Distributed Queue
- Multiple AI Models
- Streaming Responses

---

# Author

Priyanka

---
