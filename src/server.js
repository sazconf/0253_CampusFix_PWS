const { env } = require('./config/env');
const { disconnectDatabase } = require('./config/database');
const logger = require('./utils/logger');
const app = require('./app');

const server = app.listen(env.port, () => {
  logger.info(`${env.appName} started`, {
    port: env.port,
    env: env.nodeEnv,
    apiPrefix: env.apiPrefix,
    docs: `${env.appUrl}/api-docs`,
  });
});

async function shutdown(signal) {
  logger.info(`Received ${signal}, shutting down gracefully...`);
  server.close(async () => {
    await disconnectDatabase().catch(() => {});
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
