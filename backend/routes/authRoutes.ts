import { Router } from 'express';
import {
  getBootstrapStatus,
  getMe,
  login,
  logout,
  register,
  setupInitialAdmin,
} from '../controllers/authController.ts';
import { authenticate } from '../middleware/auth.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

const router = Router();

router.get('/bootstrap-status', asyncHandler(getBootstrapStatus));
router.post('/setup-admin', asyncHandler(setupInitialAdmin));
router.post('/register', asyncHandler(register));
router.post('/login', asyncHandler(login));
router.post('/logout', asyncHandler(logout));
router.get('/me', authenticate, asyncHandler(getMe));

export default router;
