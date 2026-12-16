import { Router } from 'express';
import {
  listAccessibleDocuments,
  listDocumentsForProject,
  uploadProjectDocument,
} from '../controllers/documentController.ts';
import { assignFacultyGuide } from '../controllers/facultyController.ts';
import {
  listFeedbackForProject,
  postProjectFeedback,
} from '../controllers/feedbackController.ts';
import {
  createNewProject,
  deleteExistingProject,
  getProject,
  listProjects,
  updateExistingProject,
} from '../controllers/projectController.ts';
import {
  addMemberToTeam,
  getTeam,
  removeMemberFromTeam,
} from '../controllers/teamController.ts';
import { authenticate, requireRole } from '../middleware/auth.ts';
import { uploadDocumentMiddleware } from '../middleware/upload.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

const router = Router();

router.use(authenticate);

router.get('/', asyncHandler(listProjects));
router.post('/', requireRole('student', 'admin'), asyncHandler(createNewProject));
router.get('/:id', asyncHandler(getProject));
router.put('/:id', asyncHandler(updateExistingProject));
router.delete('/:id', asyncHandler(deleteExistingProject));

// Teams
router.get('/:id/team', asyncHandler(getTeam));
router.post('/:id/team', asyncHandler(addMemberToTeam));
router.delete('/:id/team/:studentId', asyncHandler(removeMemberFromTeam));

// Documents
router.get('/:id/documents', asyncHandler(listDocumentsForProject));
router.post(
  '/:id/documents',
  uploadDocumentMiddleware.single('file'),
  asyncHandler(uploadProjectDocument)
);

// Feedback
router.get('/:id/feedback', asyncHandler(listFeedbackForProject));
router.post('/:id/feedback', requireRole('faculty', 'admin'), asyncHandler(postProjectFeedback));

// Faculty guide assignment (Admin only)
router.put('/:id/assign-faculty', requireRole('admin'), asyncHandler(assignFacultyGuide));

export { listAccessibleDocuments };
export default router;
