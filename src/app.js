// Express application factory: wires global middleware, Swagger UI, versioned routes, and error handlers.
// Exported separately from server.js so Supertest integration tests and Vercel serverless can import it directly.
// Keywords: express app, middleware pipeline, trust proxy, swagger, openapi, api-docs, error handler
const express = require('express');
const swaggerUi = require('swagger-ui-express');
const { env } = require('./config/env');
const swaggerSpec = require('./config/swagger');
const apiRoutes = require('./routes');
const { requestIdMiddleware, helmetMiddleware, corsMiddleware } = require('./middleware/security.middleware');
const { generalLimiter } = require('./middleware/rateLimit.middleware');
const { notFoundHandler, errorHandler } = require('./middleware/error.middleware');

const app = express();

// Trust the first proxy hop (Vercel/Nginx) so req.ip reflects the real client IP for rate limiting.
app.set('trust proxy', 1);

// Global middleware order matters: requestId -> security headers -> CORS -> body parsers.
app.use(requestIdMiddleware);
app.use(helmetMiddleware);
app.use(corsMiddleware);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

// Interactive Swagger / OpenAPI 3.0 Documentation (CDN assets for Vercel serverless compatibility)
// Keywords: swagger, openapi, api documentation, api-docs
const SWAGGER_UI_CDN = 'https://unpkg.com/swagger-ui-dist@5.18.2';
app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    explorer: true,
    customCssUrl: `${SWAGGER_UI_CDN}/swagger-ui.css`,
    customJs: [
      `${SWAGGER_UI_CDN}/swagger-ui-bundle.js`,
      `${SWAGGER_UI_CDN}/swagger-ui-standalone-preset.js`,
    ],
  })
);
app.get('/api-docs.json', (_req, res) => res.json(swaggerSpec));

// General API rate limiter and mounted v1 routes (/api/v1/*)
// Keywords: rate limiter, api prefix, versioned routes
app.use(env.apiPrefix, generalLimiter, apiRoutes);

// Root info endpoint for quick browser verification
app.get('/', (_req, res) => {
  res.json({
    success: true,
    message: `${env.appName} is running.`,
    data: {
      docs: '/api-docs',
      health: `${env.apiPrefix}/health`,
    },
    meta: { timestamp: new Date().toISOString() },
  });
});

// Fallback 404 and centralized error handler MUST be registered last.
// Keywords: 404, global error handler, middleware order
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
