const express = require('express');
const swaggerUi = require('swagger-ui-express');
const { env } = require('./config/env');
const swaggerSpec = require('./config/swagger');
const apiRoutes = require('./routes');
const { requestIdMiddleware, helmetMiddleware, corsMiddleware } = require('./middleware/security.middleware');
const { generalLimiter } = require('./middleware/rateLimit.middleware');
const { notFoundHandler, errorHandler } = require('./middleware/error.middleware');

const app = express();

app.set('trust proxy', 1);

app.use(requestIdMiddleware);
app.use(helmetMiddleware);
app.use(corsMiddleware);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

// Interactive Swagger / OpenAPI 3.0 Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { explorer: true }));
app.get('/api-docs.json', (_req, res) => res.json(swaggerSpec));

// General API rate limiter and mounted v1 routes
app.use(env.apiPrefix, generalLimiter, apiRoutes);

// Root info endpoint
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

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
