# Participatory Budgeting Platform (Backend)

An enterprise-grade, RESTful API backend for local government participatory budgeting initiatives built with Node.js, Express, MongoDB (Mongoose), Socket.IO, and Google Gemini AI.

---

## 🏛 Architecture Overview

```
/src
  /config        # Database connection, environment schema validation, Swagger, Gemini
  /models        # Mongoose database models & indexes
  /controllers   # Thin HTTP controllers (request parsing, service invocation, response)
  /services      # Core business logic layer & external integrations
  /routes        # Express routers mounted under /api/v1
  /middlewares   # JWT authentication, RBAC, schema validation, error handler, rate limits
  /validators    # Joi validation schemas for body, query, and params
  /utils         # ApiError, ApiResponse, asyncHandler, pagination helpers
  /jobs          # Scheduled cron tasks & database seeding scripts
  /sockets       # Socket.IO event handlers and rooms
  app.js         # Express application configuration & middleware pipeline
  server.js      # Server bootstrapper, DB connection, graceful shutdown handling
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js**: v20+ LTS (tested on v24)
- **MongoDB**: v6.0+ instance running locally or on MongoDB Atlas
- **npm**: v10+

### Installation

1. Clone or navigate to the repository directory:
   ```bash
   cd "Local Government"
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Setup environment variables:
   ```bash
   cp .env.example .env
   ```
   Configure `.env` with your MongoDB URI, JWT secret, and optional Gemini API key.

---

## 🛠 Available NPM Scripts

| Script | Command | Purpose |
|---|---|---|
| `npm run dev` | `nodemon src/server.js` | Runs development server with live reload |
| `npm start` | `node src/server.js` | Starts server in production mode |
| `npm run lint` | `eslint src/` | Checks code formatting and linter rules |
| `npm run lint:fix` | `eslint src/ --fix` | Automatically fixes autofixable lint errors |
| `npm run format` | `prettier --write "src/**/*.js"` | Formats codebase with Prettier |
| `npm test` | `jest` | Runs automated test suite |
| `npm run seed` | `node src/jobs/seed.js` | Seeds initial reference data and users |

---

## 📖 API Documentation & Swagger

Interactive Swagger OpenAPI 3.0 documentation is available when the server is running:
- **Swagger UI**: [http://localhost:5000/api/v1/docs](http://localhost:5000/api/v1/docs)
- **OpenAPI JSON**: [http://localhost:5000/api/v1/docs.json](http://localhost:5000/api/v1/docs.json)

Identity provider configuration, privacy behavior, routes, and the ballot index migration are documented in [docs/identity-verification.md](docs/identity-verification.md).

---

## 🩺 System Health Check

- **Endpoint**: `GET /api/v1/health`
- **Sample Response**:
  ```json
  {
    "success": true,
    "message": "System is healthy",
    "data": {
      "status": "healthy",
      "timestamp": "2026-10-15T05:50:00.000Z",
      "uptime": {
        "seconds": 45,
        "formatted": "45s"
      },
      "database": {
        "status": "connected",
        "readyState": 1,
        "host": "127.0.0.1",
        "dbName": "participatory_budgeting",
        "isHealthy": true
      },
      "environment": "development",
      "version": "1.0.0",
      "memory": {
        "rss": "52.41 MB",
        "heapTotal": "28.50 MB",
        "heapUsed": "19.34 MB",
        "external": "4.12 MB"
      }
    }
  }
  ```
