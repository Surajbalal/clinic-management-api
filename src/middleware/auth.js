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
    const payload = jwt.verify(token, env.jwt.accessSecret);
    const userId = Number(payload.sub);

    if (payload.type !== 'access' || !Number.isInteger(userId) || userId <= 0) {
      next(unauthorized('Invalid access token'));
      return;
    }

    req.user = {
      id: userId,
      role: payload.role,
      email: payload.email,
    };
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      next(unauthorized('Access token has expired. Please refresh your token.'));
      return;
    }
    next(unauthorized('Invalid access token'));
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
