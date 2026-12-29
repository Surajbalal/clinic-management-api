import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  changeAppointmentStatus,
  createNote,
  getAppointment,
  getAppointments,
  getNotes,
  requestAppointment,
} from '../controllers/appointment.controller.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { todayISO } from '../lib/validate.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const appointmentIdValidation = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('appointment id must be a positive integer'),
];

const createAppointmentValidation = [
  body('doctorId')
    .isInt({ min: 1 })
    .withMessage('doctorId must be a positive integer'),
  body('appointmentDate')
    .notEmpty()
    .withMessage('appointmentDate is required')
    .bail()
    .isString()
    .withMessage('appointmentDate must be a date in YYYY-MM-DD format')
    .bail()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('appointmentDate must be a date in YYYY-MM-DD format')
    .bail()
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage('appointmentDate must be a valid calendar date')
    .bail()
    .custom((value) => {
      if (value < todayISO()) {
        throw new Error('appointmentDate cannot be in the past');
      }
      return true;
    }),
  body('reason')
    .notEmpty()
    .withMessage('reason is required')
    .bail()
    .isString()
    .withMessage('reason must be a string')
    .bail()
    .trim()
    .isLength({ min: 3, max: 500 })
    .withMessage('reason must be between 3 and 500 characters'),
];

const updateStatusValidation = [
  ...appointmentIdValidation,
  body('status')
    .notEmpty()
    .withMessage('status is required')
    .bail()
    .isString()
    .withMessage('status must be a string')
    .bail()
    .trim()
    .isIn(['ACCEPTED', 'REJECTED', 'COMPLETED'])
    .withMessage('status must be ACCEPTED, REJECTED, or COMPLETED'),
];

const createNoteValidation = [
  ...appointmentIdValidation,
  body('content')
    .notEmpty()
    .withMessage('content is required')
    .bail()
    .isString()
    .withMessage('content must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 5000 })
    .withMessage('content must be between 1 and 5000 characters'),
];

router.post(
  '/',
  authenticate,
  requireRole('PATIENT'),
  createAppointmentValidation,
  validate,
  asyncHandler(requestAppointment),
);
router.get('/', authenticate, asyncHandler(getAppointments));
router.get(
  '/:id',
  authenticate,
  appointmentIdValidation,
  validate,
  asyncHandler(getAppointment),
);
router.patch(
  '/:id/status',
  authenticate,
  updateStatusValidation,
  validate,
  asyncHandler(changeAppointmentStatus),
);
router.post(
  '/:id/notes',
  authenticate,
  requireRole('DOCTOR'),
  createNoteValidation,
  validate,
  asyncHandler(createNote),
);
router.get(
  '/:id/notes',
  authenticate,
  appointmentIdValidation,
  validate,
  asyncHandler(getNotes),
);

export default router;
