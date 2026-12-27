// HTTP server entrypoint for local dev and VPS (PM2). Not used by Vercel serverless.
// Keywords: server startup, listen, graceful shutdown, sigterm, sigint, prisma disconnect
const { env } = require('./config/env');
const { disconnectDatabase } = require('./config/database');
const logger = require('./utils/logger');
const app = require('./app');

// Start listening on the configured port (default 3000)
const server = app.listen(env.port, () => {
  logger.info(`${env.appName} started`, {
    port: env.port,
    env: env.nodeEnv,
    apiPrefix: env.apiPrefix,
    docs: `${env.appUrl}/api-docs`,
  });
});

// Graceful shutdown stops accepting new requests and closes the Prisma DB pool cleanly.
// Async because disconnectDatabase() returns a Promise.
async function shutdown(signal) {
  logger.info(`Received ${signal}, shutting down gracefully...`);
  server.close(async () => {
    await disconnectDatabase().catch(() => {});
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
