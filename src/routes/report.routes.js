import { Router } from 'express';
import {
  downloadReport,
  listMyReports,
  removeReport,
  upload,
} from '../controllers/report.controller.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.post('/', authenticate, requireRole('PATIENT'), asyncHandler(upload));
router.get('/', authenticate, requireRole('PATIENT'), asyncHandler(listMyReports));
router.get('/:id/download', authenticate, asyncHandler(downloadReport));
router.delete('/:id', authenticate, requireRole('PATIENT'), asyncHandler(removeReport));

export default router;
