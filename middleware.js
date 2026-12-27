/**
 * Vercel Edge Middleware — CampusFix API Gateway (CPMK 4)
 * Purpose: Runs at the CDN edge BEFORE requests reach Express or the VPS.
 *
 * Responsibilities:
 *  1. Validates Authorization Bearer header presence/format on protected /api/v1/* routes (HTTP 401).
 *  2. Applies lightweight edge rate limiting per client IP & route bucket (HTTP 429).
 *  3. Attaches proxy metadata headers (X-Gateway-Proxy, X-Request-Id, X-Forwarded-For).
 *  4. Proxies requests to BACKEND_INTERNAL_URL (VPS via Tailscale / HTTPS tunnel) when configured,
 *     or continues directly to the Vercel serverless Express entrypoint.
 *
 * Keywords: gateway, edge middleware, vercel, proxy, reverse proxy, rate limit, bearer token, cors preflight
 */

// Matcher tells Vercel to run this gateway only on /api/v1/* API paths (not /api-docs static assets).
export const config = {
  matcher: ['/api/v1/:path*'],
};

// Public endpoints that do NOT require an Authorization Bearer token at the gateway.
const PUBLIC_PATHS = new Set([
  '/api/v1/health',
  '/api/v1/auth/register',
  '/api/v1/auth/login',
  '/api/v1/auth/refresh',
]);

// In-memory sliding window map: key ("bucket:ip") -> { count, resetAt }
const rateBuckets = new Map();

// Checks whether a client IP exceeded its request quota inside the current time window.
// Keywords: rate limiting, 429, retry-after, brute force protection
function checkEdgeRateLimit(key, maxRequests, windowMs) {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfter: 0 };
  }
  if (entry.count >= maxRequests) {
    return { allowed: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count += 1;
  return { allowed: true, retryAfter: 0 };
}

function jsonError(status, message, extraHeaders = {}) {
  return new Response(
    JSON.stringify({
      success: false,
      message,
      meta: { timestamp: new Date().toISOString(), gateway: 'vercel-edge' },
    }),
    {
      status,
      headers: {
        'Content-Type': 'application/json',
        'X-Gateway-Proxy': 'campusfix-edge-gateway',
        ...extraHeaders,
      },
    }
  );
}

// Async because forwarding a request body with fetch() and reading upstream responses returns Promises.
// Keywords: async, await, gateway handler, options preflight, x-request-id, x-gateway-proxy
export default async function middleware(request) {
  const url = new URL(request.url);
  const { pathname } = url;

  // Allow CORS preflight requests through cleanly
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': request.headers.get('origin') || '*',
        'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Request-Id',
      },
    });
  }

  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const clientIp =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';

  // 1. Validate Authorization header on protected routes at the gateway edge
  if (!PUBLIC_PATHS.has(pathname)) {
    const authHeader = request.headers.get('authorization') || '';
    if (!authHeader.startsWith('Bearer ') || authHeader.slice(7).trim().length < 10) {
      return jsonError(401, 'Gateway rejected request: missing or malformed Bearer token.', {
        'X-Request-Id': requestId,
      });
    }
  }

  // 2. Apply edge rate limiting by route sensitivity
  let bucket = 'general';
  let maxRequests = 100;
  let windowMs = 60_000;

  if (pathname.startsWith('/api/v1/auth/')) {
    bucket = 'auth';
    maxRequests = 20;
  } else if (pathname.startsWith('/api/v1/chat/')) {
    bucket = 'ai';
    maxRequests = 20;
  }

  const limit = checkEdgeRateLimit(`${bucket}:${clientIp}`, maxRequests, windowMs);
  if (!limit.allowed) {
    return jsonError(429, `Gateway rate limit exceeded for ${bucket} routes.`, {
      'Retry-After': String(limit.retryAfter),
      'X-Request-Id': requestId,
    });
  }

  // 3. Forward to VPS backend over Tailscale / HTTPS tunnel if BACKEND_INTERNAL_URL is set
  const backendBase = (process.env.BACKEND_INTERNAL_URL || '').replace(/\/+$/, '');
  const forwardedHeaders = new Headers(request.headers);
  forwardedHeaders.set('X-Gateway-Proxy', 'campusfix-edge-gateway');
  forwardedHeaders.set('X-Request-Id', requestId);
  forwardedHeaders.set('X-Forwarded-For', clientIp);

  if (backendBase) {
    const targetUrl = `${backendBase}${pathname}${url.search}`;
    const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
    try {
      const upstream = await fetch(targetUrl, {
        method: request.method,
        headers: forwardedHeaders,
        body: hasBody ? await request.arrayBuffer() : undefined,
      });
      const responseHeaders = new Headers(upstream.headers);
      responseHeaders.set('X-Gateway-Proxy', 'campusfix-edge-gateway');
      responseHeaders.set('X-Request-Id', requestId);
      return new Response(upstream.body, {
        status: upstream.status,
        headers: responseHeaders,
      });
    } catch {
      return jsonError(502, 'Gateway failed to reach upstream CampusFix VPS backend.', {
        'X-Request-Id': requestId,
      });
    }
  }

  // Fallback: continue to Vercel serverless Express handler with gateway headers attached
  return new Response(null, {
    headers: {
      'x-middleware-next': '1',
      'X-Gateway-Proxy': 'campusfix-edge-gateway',
      'X-Request-Id': requestId,
    },
  });
}
