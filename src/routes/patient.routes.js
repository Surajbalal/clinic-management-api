import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  getMyProfile,
  getPatientProfile,
  getPatientReports,
  updateMyProfile,
} from '../controllers/patient.controller.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { BLOOD_GROUPS, todayISO } from '../lib/validate.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const patientIdValidation = [
  param('patientId')
    .isInt({ min: 1 })
    .withMessage('patientId must be a positive integer'),
];

const updateProfileValidation = [
  body().custom((_, { req }) => {
    const payload = req.body || {};
    const hasDob = Object.prototype.hasOwnProperty.call(payload, 'dateOfBirth');
    const hasBlood = Object.prototype.hasOwnProperty.call(payload, 'bloodGroup');
    const hasAllergies = Object.prototype.hasOwnProperty.call(payload, 'allergies');
    if (!hasDob && !hasBlood && !hasAllergies) {
      throw new Error('Provide at least one of dateOfBirth, bloodGroup, or allergies');
    }
    return true;
  }),
  body('dateOfBirth')
    .optional()
    .custom((value) => {
      if (value === null || value === '') return true;
      if (typeof value !== 'string' || !DATE_RE.test(value)) {
        throw new Error('dateOfBirth must be a date in YYYY-MM-DD format');
      }
      const [year, month, day] = value.split('-').map(Number);
      const parsed = new Date(Date.UTC(year, month - 1, day));
      if (
        parsed.getUTCFullYear() !== year
        || parsed.getUTCMonth() !== month - 1
        || parsed.getUTCDate() !== day
      ) {
        throw new Error('dateOfBirth must be a valid calendar date');
      }
      if (value >= todayISO()) {
        throw new Error('dateOfBirth must be in the past');
      }
      if (value < '1900-01-01') {
        throw new Error('dateOfBirth is too far in the past');
      }
      return true;
    }),
  body('bloodGroup')
    .optional()
    .custom((value) => {
      if (value === null || value === '') return true;
      if (typeof value !== 'string' || !BLOOD_GROUPS.has(value.trim().toUpperCase())) {
        throw new Error('bloodGroup must be one of A+, A-, B+, B-, AB+, AB-, O+, O-');
      }
      return true;
    }),
  body('allergies')
    .optional()
    .custom((value) => {
      if (value === null || value === '') return true;
      if (typeof value !== 'string') {
        throw new Error('allergies must be a string');
      }
      const trimmed = value.trim();
      if (trimmed.length < 1 || trimmed.length > 2000) {
        throw new Error('allergies must be between 1 and 2000 characters');
      }
      return true;
    }),
];

router.get('/me', authenticate, requireRole('PATIENT'), asyncHandler(getMyProfile));
router.put(
  '/me',
  authenticate,
  requireRole('PATIENT'),
  updateProfileValidation,
  validate,
  asyncHandler(updateMyProfile),
);
router.get(
  '/:patientId',
  authenticate,
  requireRole('DOCTOR'),
  patientIdValidation,
  validate,
  asyncHandler(getPatientProfile),
);
router.get(
  '/:patientId/reports',
  authenticate,
  requireRole('DOCTOR'),
  patientIdValidation,
  validate,
  asyncHandler(getPatientReports),
);

export default router;
