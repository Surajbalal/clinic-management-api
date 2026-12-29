import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { forbidden, unauthorized } from '../lib/errors.js';

export function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    next(unauthorized('Bearer token is required'));
    return;
  }

  try {
    const payload = jwt.verify(token, env.jwt.secret);
    req.user = {
      id: Number(payload.sub),
      role: payload.role,
      email: payload.email,
    };
    next();
  } catch {
    next(unauthorized('Invalid or expired token'));
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      next(forbidden(`This action requires role: ${roles.join(' or ')}`));
      return;
    }
    next();
  };
}
