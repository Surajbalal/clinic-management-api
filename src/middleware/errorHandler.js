import multer from 'multer';
import { AppError } from '../lib/errors.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    const message = err.code === 'LIMIT_FILE_SIZE'
      ? 'File must be 5 MB or smaller'
      : err.message;
    res.status(status).json({ success: false, message });
    return;
  }

  if (err instanceof AppError) {
    const body = { success: false, message: err.message };
    if (err.errors) body.errors = err.errors;
    res.status(err.status).json(body);
    return;
  }

  if (err && err.code === 'ER_DUP_ENTRY') {
    res.status(409).json({ success: false, message: 'Email is already registered' });
    return;
  }

  console.error(err);
  res.status(500).json({ success: false, message: 'Internal server error' });
}
