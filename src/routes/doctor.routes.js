import { Router } from 'express';
import { searchDoctors } from '../controllers/doctor.controller.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, asyncHandler(searchDoctors));

export default router;
