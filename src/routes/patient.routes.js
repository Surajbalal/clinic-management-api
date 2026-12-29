import { Router } from 'express';
import {
  getMyProfile,
  getPatientProfile,
  getPatientReports,
  updateMyProfile,
} from '../controllers/patient.controller.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/me', authenticate, requireRole('PATIENT'), asyncHandler(getMyProfile));
router.put('/me', authenticate, requireRole('PATIENT'), asyncHandler(updateMyProfile));
router.get('/:patientId', authenticate, requireRole('DOCTOR'), asyncHandler(getPatientProfile));
router.get('/:patientId/reports', authenticate, requireRole('DOCTOR'), asyncHandler(getPatientReports));

export default router;
