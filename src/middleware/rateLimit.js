import { rateLimit } from 'express-rate-limit';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

function isHealthCheck(req) {
  const normalizedPath = req.path.replace(/\/+$/, '') || '/';
  return normalizedPath === '/health' || normalizedPath === '/api/health';
}

export const globalLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES_MS,
  limit: 200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isHealthCheck,
  message: {
    success: false,
    message: 'Too many requests. Please try again later.',
  },
});

export const authLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES_MS,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again later.',
  },
});
