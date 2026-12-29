import { Router } from 'express';
import { query } from 'express-validator';
import { searchDoctors } from '../controllers/doctor.controller.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const searchDoctorsValidation = [
  query('specialization')
    .notEmpty()
    .withMessage('specialization is required')
    .bail()
    .isString()
    .withMessage('specialization must be a string')
    .bail()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('specialization must be between 2 and 120 characters'),
];

router.get('/', authenticate, searchDoctorsValidation, validate, asyncHandler(searchDoctors));

export default router;
