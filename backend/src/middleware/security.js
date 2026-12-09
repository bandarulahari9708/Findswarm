/**
 * Centralized security headers, lightweight in-memory rate limiting,
 * 404 handler, and global Express error middleware.
 */

const rateBuckets = new Map();

export function securityHeaders(_req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}

export function createRateLimiter({ windowMs = 60_000, max = 60 } = {}) {
  return (req, res, next) => {
    const ip =
      req.headers['x-forwarded-for']?.toString().split(',')[0].trim() ||
      req.socket?.remoteAddress ||
      'local';
    const key = `${req.baseUrl}:${ip}`;
    const now = Date.now();
    const record = rateBuckets.get(key);

    if (!record || record.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (record.count >= max) {
      return res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
      });
    }

    record.count += 1;
    return next();
  };
}

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'API route not found.' });
}

export function errorHandler(err, _req, res, _next) {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Uploaded image exceeds the 8 MB size limit.' });
  }
  if (err?.message === 'UNSUPPORTED_IMAGE_TYPE') {
    return res
      .status(400)
      .json({ error: 'Unsupported file type. Please upload PNG, JPEG, WebP, GIF, or SVG.' });
  }
  const status = err?.statusCode || 500;
  return res.status(status).json({
    error: status >= 500 ? 'Internal server error.' : err.message || 'Request failed.',
  });
}
