import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import {
  canUserAccessProject,
  createFeedbackRecord,
  getProjectById,
  listFeedbackForProjects,
  listProjectFeedback,
  listProjectsForUser,
  updateProject,
} from '../services/dataService.ts';
import { isValidStatus, isValidUuid, normalizeText } from '../utils/validators.ts';

export async function listAccessibleFeedback(req: AuthenticatedRequest, res: Response): Promise<void> {
  const projects = await listProjectsForUser(req.user!);
  const projectIds = projects.map((p) => p.id);
  const feedback = await listFeedbackForProjects(projectIds);
  res.json({ feedback });
}

export async function listFeedbackForProject(req: AuthenticatedRequest, res: Response): Promise<void> {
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
    res.status(403).json({ error: 'You do not have access to this project feedback.' });
    return;
  }

  const feedback = await listProjectFeedback(projectId);
  res.json({ feedback });
}

export async function postProjectFeedback(req: AuthenticatedRequest, res: Response): Promise<void> {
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

  const user = req.user!;
  const isAssignedFaculty = user.role === 'faculty' && project.faculty_id === user.id;
  if (user.role !== 'admin' && !isAssignedFaculty) {
    res.status(403).json({ error: 'Only the assigned faculty guide or an administrator can post review feedback.' });
    return;
  }

  const comments = normalizeText(req.body?.comments, 4000);
  if (comments.length < 2) {
    res.status(400).json({ error: 'Feedback comment must be at least 2 characters.' });
    return;
  }

  if (req.body?.status !== undefined && req.body.status !== '') {
    if (!isValidStatus(req.body.status)) {
      res.status(400).json({ error: 'Invalid project status.' });
      return;
    }
    await updateProject(projectId, { status: req.body.status });
  }

  const item = await createFeedbackRecord({
    projectId,
    facultyId: user.id,
    comments,
  });

  res.status(201).json({ feedback: item });
}
