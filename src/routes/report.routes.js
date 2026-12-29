import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  downloadReport,
  listMyReports,
  removeReport,
  upload,
} from '../controllers/report.controller.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { handleReportUpload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const reportIdValidation = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('report id must be a positive integer'),
];

const uploadReportValidation = [
  body('title')
    .notEmpty()
    .withMessage('title is required')
    .bail()
    .isString()
    .withMessage('title must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('title must be between 1 and 200 characters'),
];

router.post(
  '/',
  authenticate,
  requireRole('PATIENT'),
  handleReportUpload,
  uploadReportValidation,
  validate,
  asyncHandler(upload),
);
router.get('/', authenticate, requireRole('PATIENT'), asyncHandler(listMyReports));
router.get(
  '/:id/download',
  authenticate,
  reportIdValidation,
  validate,
  asyncHandler(downloadReport),
);
router.delete(
  '/:id',
  authenticate,
  requireRole('PATIENT'),
  reportIdValidation,
  validate,
  asyncHandler(removeReport),
);

export default router;
