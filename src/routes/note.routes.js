import { Router } from 'express';
import { editNote, removeNote } from '../controllers/note.controller.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.patch('/:id', authenticate, asyncHandler(editNote));
router.delete('/:id', authenticate, asyncHandler(removeNote));

export default router;
