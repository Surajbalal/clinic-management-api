import { Router } from 'express';
import { body, param } from 'express-validator';
import { editNote, removeNote } from '../controllers/note.controller.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const noteIdValidation = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('note id must be a positive integer'),
];

const editNoteValidation = [
  ...noteIdValidation,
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

router.patch('/:id', authenticate, editNoteValidation, validate, asyncHandler(editNote));
router.delete('/:id', authenticate, noteIdValidation, validate, asyncHandler(removeNote));

export default router;
