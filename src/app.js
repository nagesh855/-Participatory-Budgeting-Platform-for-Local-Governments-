import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import hpp from 'hpp';
import swaggerUi from 'swagger-ui-express';

import { env } from './config/env.js';
import { swaggerSpec } from './config/swagger.js';
import apiRouter from './routes/index.js';
import { globalLimiter } from './middlewares/rateLimiter.middleware.js';
import { notFound } from './middlewares/notFound.middleware.js';
import { errorHandler } from './middlewares/error.middleware.js';

const app = express();

// 1. HTTP Security Headers with Helmet
app.use(
  helmet({
    contentSecurityPolicy: false, // Disabled for ease of Swagger UI rendering
    crossOriginEmbedderPolicy: false
  })
);

// 2. CORS configuration (configurable origin with credentials support)
const allowedOrigins = [env.CLIENT_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'].filter(Boolean);
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, Postman)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS origin ${origin} not permitted`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Idempotency-Key', 'X-Identity-Token']
  })
);

// 3. Request Logging via Morgan
if (!env.isTest) {
  app.use(morgan(env.isProduction ? 'combined' : 'dev'));
}

// 4. Response Compression
app.use(compression());

// 5. Body Parsers with configurable payload limits
app.use(express.json({ limit: env.BODY_LIMIT }));
app.use(express.urlencoded({ extended: true, limit: env.BODY_LIMIT }));
app.use(cookieParser());

// 6. Data Sanitization against NoSQL query injection
app.use(mongoSanitize());

// 7. Prevent HTTP Parameter Pollution
app.use(
  hpp({
    whitelist: ['sort', 'page', 'limit', 'status', 'category', 'district', 'tags']
  })
);

// 8. Global API Rate Limiter
app.use('/api', globalLimiter);

// 9. Interactive OpenAPI / Swagger Documentation
app.use('/api/v1/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: 'Participatory Budgeting API Docs',
  customCss: '.swagger-ui .topbar { display: none }'
}));

// Provide raw Swagger JSON endpoint
app.get('/api/v1/docs.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

// 10. Mount Master API Router
app.use('/api/v1', apiRouter);

// 11. Handle Undefined Routes (404)
app.use(notFound);

// 12. Centralized Error Handling Middleware
app.use(errorHandler);

export default app;
