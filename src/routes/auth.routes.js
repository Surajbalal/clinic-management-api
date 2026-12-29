import { Router } from 'express';
import { body } from 'express-validator';
import { login, logout, refresh, register } from '../controllers/auth.controller.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const registerValidation = [
  body('name')
    .notEmpty()
    .withMessage('name is required')
    .bail()
    .isString()
    .withMessage('name must be a string')
    .bail()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('name must be between 2 and 120 characters'),
  body('email')
    .notEmpty()
    .withMessage('email is required')
    .bail()
    .isString()
    .withMessage('email must be a string')
    .bail()
    .trim()
    .isLength({ min: 5, max: 255 })
    .withMessage('email must be between 5 and 255 characters')
    .bail()
    .isEmail()
    .withMessage('email must be a valid email address')
    .toLowerCase(),
  body('password')
    .isString()
    .withMessage('password must be between 8 and 72 characters')
    .bail()
    .isLength({ min: 8, max: 72 })
    .withMessage('password must be between 8 and 72 characters'),
  body('role')
    .notEmpty()
    .withMessage('role is required')
    .bail()
    .isString()
    .withMessage('role must be a string')
    .bail()
    .trim()
    .isIn(['PATIENT', 'DOCTOR'])
    .withMessage('role must be PATIENT or DOCTOR'),
  body('specialization').custom((value, { req }) => {
    const role = typeof req.body?.role === 'string' ? req.body.role.trim() : req.body?.role;
    if (role === 'DOCTOR') {
      if (value === undefined || value === null || value === '') {
        throw new Error('specialization is required');
      }
      if (typeof value !== 'string') {
        throw new Error('specialization must be a string');
      }
      const trimmed = value.trim();
      if (trimmed.length < 2 || trimmed.length > 120) {
        throw new Error('specialization must be between 2 and 120 characters');
      }
    } else if (value !== undefined && value !== null && value !== '') {
      throw new Error('specialization is only allowed when role is DOCTOR');
    }
    return true;
  }),
];

const loginValidation = [
  body('email')
    .notEmpty()
    .withMessage('email is required')
    .bail()
    .isString()
    .withMessage('email must be a string')
    .bail()
    .trim()
    .isLength({ min: 5, max: 255 })
    .withMessage('email must be between 5 and 255 characters')
    .bail()
    .isEmail()
    .withMessage('email must be a valid email address')
    .toLowerCase(),
  body('password')
    .isString()
    .withMessage('password is required')
    .bail()
    .notEmpty()
    .withMessage('password is required'),
];

const refreshTokenValidation = [
  body('refreshToken')
    .notEmpty()
    .withMessage('refreshToken is required')
    .bail()
    .isString()
    .withMessage('refreshToken must be a string')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('refreshToken is required')
    .bail()
    .isLength({ max: 2048 })
    .withMessage('refreshToken must be between 1 and 2048 characters'),
];

router.post('/register', authLimiter, registerValidation, validate, asyncHandler(register));
router.post('/login', authLimiter, loginValidation, validate, asyncHandler(login));
router.post('/refresh', authLimiter, refreshTokenValidation, validate, asyncHandler(refresh));
router.post('/logout', refreshTokenValidation, validate, asyncHandler(logout));

export default router;
