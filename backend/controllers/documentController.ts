import path from 'node:path';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import {
  canUserAccessProject,
  createDocumentRecord,
  deleteDocumentRecord,
  getDocumentById,
  getProjectById,
  isStudentMemberOfProject,
  listDocumentsForProjects,
  listProjectDocuments,
  listProjectsForUser,
  readStoredFile,
} from '../services/dataService.ts';
import { sanitizeFileName } from '../utils/crypto.ts';
import { ALLOWED_DOCUMENT_MIMES, isValidUuid } from '../utils/validators.ts';

function getDocumentFormatLabel(mime: string, originalName: string): string {
  if (ALLOWED_DOCUMENT_MIMES[mime]) {
    return ALLOWED_DOCUMENT_MIMES[mime];
  }
  const ext = path.extname(originalName).toLowerCase().replace('.', '').toUpperCase();
  return ext || 'FILE';
}

function getContentTypeForExtension(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.docx') {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (ext === '.pptx') {
    return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  }
  return 'application/octet-stream';
}

export async function listAccessibleDocuments(req: AuthenticatedRequest, res: Response): Promise<void> {
  const projects = await listProjectsForUser(req.user!);
  const projectIds = projects.map((p) => p.id);
  const documents = await listDocumentsForProjects(projectIds);
  res.json({ documents });
}

export async function listDocumentsForProject(req: AuthenticatedRequest, res: Response): Promise<void> {
  const projectId = String(req.params.id || '');
  if (!isValidUuid(projectId)) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }

  const project = await getProjectById(projectId);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const allowed = await canUserAccessProject(project, req.user!);
  if (!allowed) {
    res.status(403).json({ error: 'You do not have access to this project.' });
    return;
  }

  const documents = await listProjectDocuments(projectId);
  res.json({ documents });
}

export async function uploadProjectDocument(req: AuthenticatedRequest, res: Response): Promise<void> {
  const projectId = String(req.params.id || '');
  if (!isValidUuid(projectId)) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }

  const project = await getProjectById(projectId);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const canUpload =
    req.user!.role === 'admin' ||
    (req.user!.role === 'student' && (await isStudentMemberOfProject(projectId, req.user!.id)));
  if (!canUpload) {
    res.status(403).json({ error: 'Only project team members or administrators can upload documents.' });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: 'Please select a PDF, DOCX, or PPTX file to upload.' });
    return;
  }

  const fileTypeLabel = getDocumentFormatLabel(req.file.mimetype, req.file.originalname);
  const document = await createDocumentRecord({
    projectId,
    uploadedBy: req.user!.id,
    originalName: req.file.originalname,
    mimeType: getContentTypeForExtension(req.file.originalname),
    fileTypeLabel,
    buffer: req.file.buffer,
  });

  res.status(201).json({ document });
}

export async function downloadDocument(req: AuthenticatedRequest, res: Response): Promise<void> {
  const docId = String(req.params.id || '');
  if (!isValidUuid(docId)) {
    res.status(400).json({ error: 'Invalid document ID.' });
    return;
  }

  const doc = await getDocumentById(docId);
  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }

  const project = await getProjectById(doc.project_id);
  if (!project) {
    res.status(404).json({ error: 'Parent project not found.' });
    return;
  }

  const allowed = await canUserAccessProject(project, req.user!);
  if (!allowed) {
    res.status(403).json({ error: 'You do not have permission to download this document.' });
    return;
  }

  const fileBuffer = await readStoredFile(doc.file_path);
  const safeDownloadName = sanitizeFileName(doc.file_name);

  res.setHeader('Content-Type', getContentTypeForExtension(doc.file_name));
  res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(fileBuffer);
}

export async function deleteDocument(req: AuthenticatedRequest, res: Response): Promise<void> {
  const docId = String(req.params.id || '');
  if (!isValidUuid(docId)) {
    res.status(400).json({ error: 'Invalid document ID.' });
    return;
  }

  const doc = await getDocumentById(docId);
  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }

  const project = await getProjectById(doc.project_id);
  if (!project) {
    res.status(404).json({ error: 'Parent project not found.' });
    return;
  }

  const canDelete =
    req.user!.role === 'admin' ||
    doc.uploaded_by === req.user!.id ||
    project.created_by === req.user!.id;

  if (!canDelete) {
    res.status(403).json({ error: 'You do not have permission to delete this document.' });
    return;
  }

  await deleteDocumentRecord(doc);
  res.json({ message: 'Document deleted successfully.' });
}
