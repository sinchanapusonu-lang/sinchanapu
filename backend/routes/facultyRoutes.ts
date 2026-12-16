import { Router } from 'express';
import {
  getFacultyProjects,
  listFacultyDirectory,
} from '../controllers/facultyController.ts';
import { authenticate, requireRole } from '../middleware/auth.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

const router = Router();

router.use(authenticate);
router.get('/projects', requireRole('faculty', 'admin'), asyncHandler(getFacultyProjects));
router.get('/directory', requireRole('admin'), asyncHandler(listFacultyDirectory));

export default router;
