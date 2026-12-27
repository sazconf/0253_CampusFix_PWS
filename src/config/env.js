// Centralized environment loader & validator: reads .env once and exports typed configuration defaults.
// Why: Keeps secrets and tunables out of source code (12-factor app principle).
// Keywords: env, dotenv, config, jwt secret, cors origins, rate limit config, environment variables
require('dotenv').config();

function parseIntOrDefault(value, fallback) {
  const parsed = parseInt(String(value ?? ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseList(value, fallback) {
  if (!value || String(value).trim() === '') return fallback;
  return String(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

const MIN_SECRET_LENGTH = {
  HS256: 32,
  HS384: 48,
  HS512: 64,
};

const jwtAlgorithm = String(process.env.JWT_ALGORITHM || 'HS256').trim().toUpperCase();
const jwtSecret = String(process.env.JWT_SECRET || '').trim();

const env = {
  nodeEnv: String(process.env.NODE_ENV || 'development').toLowerCase(),
  isProduction: String(process.env.NODE_ENV || '').toLowerCase() === 'production',
  isTest: String(process.env.NODE_ENV || '').toLowerCase() === 'test',
  port: parseIntOrDefault(process.env.PORT, 3000),
  appName: process.env.APP_NAME || 'CampusFix Web Service API',
  appUrl: String(process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, ''),
  apiPrefix: `/${String(process.env.API_PREFIX || '/api/v1').replace(/^\/+|\/+$/g, '')}`,

  jwt: {
    secret: jwtSecret,
    algorithm: MIN_SECRET_LENGTH[jwtAlgorithm] ? jwtAlgorithm : 'HS256',
    issuer: String(process.env.JWT_ISSUER || process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, ''),
    audience: String(process.env.JWT_AUDIENCE || 'campusfix-web-client').trim(),
    accessTtlSeconds: parseIntOrDefault(process.env.JWT_ACCESS_TTL_SECONDS, 900),
    refreshTtlSeconds: parseIntOrDefault(process.env.REFRESH_TOKEN_TTL_SECONDS, 604800),
    minSecretLength: MIN_SECRET_LENGTH[jwtAlgorithm] || 32,
  },

  bcryptRounds: parseIntOrDefault(process.env.BCRYPT_ROUNDS, 10),

  corsOrigins: parseList(process.env.CORS_ALLOWED_ORIGINS, ['http://localhost:3000', 'http://localhost:5173']),

  rateLimit: {
    windowMs: parseIntOrDefault(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    max: parseIntOrDefault(process.env.RATE_LIMIT_MAX, 100),
    authMax: parseIntOrDefault(process.env.AUTH_RATE_LIMIT_MAX, 20),
    aiMax: parseIntOrDefault(process.env.AI_RATE_LIMIT_MAX, 20),
  },

  supabase: {
    url: String(process.env.SUPABASE_URL || '').trim(),
    serviceRoleKey: String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
    bucket: String(process.env.SUPABASE_STORAGE_BUCKET || 'campusfix-private').trim(),
  },

  upload: {
    maxSizeBytes: parseIntOrDefault(process.env.UPLOAD_MAX_SIZE_BYTES, 5 * 1024 * 1024),
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  },

  ai: {
    provider: String(process.env.AI_PROVIDER || 'gemini').toLowerCase(),
    apiKey: String(process.env.AI_API_KEY || '').trim(),
    model: String(process.env.AI_MODEL || 'gemini-2.5-flash').trim(),
    timeoutMs: parseIntOrDefault(process.env.AI_TIMEOUT_MS, 15000),
  },

  backendInternalUrl: String(process.env.BACKEND_INTERNAL_URL || '').trim(),
};

// Ensures JWT_SECRET meets minimum length for the chosen HMAC algorithm before signing/verifying.
// Keywords: jwt secret validation, HS256, HS384, HS512, security check
function validateJwtConfig() {
  if (!env.jwt.secret || env.jwt.secret.length < env.jwt.minSecretLength) {
    throw new Error(
      `JWT_SECRET must be at least ${env.jwt.minSecretLength} characters for ${env.jwt.algorithm}.`
    );
  }
}

module.exports = { env, validateJwtConfig, MIN_SECRET_LENGTH };
