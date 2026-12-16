import path from 'node:path';
import multer from 'multer';
import { ALLOWED_DOCUMENT_EXTENSIONS, ALLOWED_DOCUMENT_MIMES } from '../utils/validators.ts';

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

export const uploadDocumentMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mimeValid = Boolean(ALLOWED_DOCUMENT_MIMES[file.mimetype]);
    const extValid = ALLOWED_DOCUMENT_EXTENSIONS.has(ext);

    if (!mimeValid && !extValid) {
      cb(new Error('Only PDF, DOCX, and PPTX documents are permitted.'));
      return;
    }
    cb(null, true);
  },
});
