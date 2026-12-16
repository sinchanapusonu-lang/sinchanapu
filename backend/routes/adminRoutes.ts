import { Router } from 'express';
import {
  adminDeleteUser,
  adminListProjects,
  adminListUsers,
  adminUpdateUserRole,
} from '../controllers/adminController.ts';
import { authenticate, requireRole } from '../middleware/auth.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

const router = Router();

router.use(authenticate, requireRole('admin'));

router.get('/users', asyncHandler(adminListUsers));
router.put('/users/:id/role', asyncHandler(adminUpdateUserRole));
router.delete('/users/:id', asyncHandler(adminDeleteUser));
router.get('/projects', asyncHandler(adminListProjects));

export default router;
