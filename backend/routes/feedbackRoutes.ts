import { Router } from 'express';
import { listAccessibleFeedback } from '../controllers/feedbackController.ts';
import { authenticate } from '../middleware/auth.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

const router = Router();

router.use(authenticate);
router.get('/', asyncHandler(listAccessibleFeedback));

export default router;
