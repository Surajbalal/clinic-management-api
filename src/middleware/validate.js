import { validationResult } from 'express-validator';
import { removeUploadedFile } from '../services/report.service.js';

export async function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    next();
    return;
  }

  await removeUploadedFile(req.file?.filename);

  const errors = result.array().map((error) => error.msg);
  res.status(400).json({
    success: false,
    message: errors[0] || 'Validation failed',
    errors,
  });
}
