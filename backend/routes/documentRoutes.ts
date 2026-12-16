import { Router } from 'express';
import {
  deleteDocument,
  downloadDocument,
  listAccessibleDocuments,
} from '../controllers/documentController.ts';
import { authenticate } from '../middleware/auth.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

const router = Router();

router.use(authenticate);

router.get('/', asyncHandler(listAccessibleDocuments));
router.get('/:id/download', asyncHandler(downloadDocument));
router.delete('/:id', asyncHandler(deleteDocument));

export default router;
