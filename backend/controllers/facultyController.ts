import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import {
  findUserById,
  getProjectById,
  listProjectsForUser,
  listUsers,
  updateProject,
} from '../services/dataService.ts';
import { isValidUuid } from '../utils/validators.ts';

export async function getFacultyProjects(req: AuthenticatedRequest, res: Response): Promise<void> {
  const projects = await listProjectsForUser(req.user!);
  res.json({ projects });
}

export async function listFacultyDirectory(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const faculty = await listUsers({ role: 'faculty' });
  res.json({ faculty });
}

export async function assignFacultyGuide(req: AuthenticatedRequest, res: Response): Promise<void> {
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

  const facultyIdRaw = req.body?.faculty_id;
  let facultyId: string | null = null;

  if (facultyIdRaw !== null && facultyIdRaw !== undefined && facultyIdRaw !== '') {
    if (!isValidUuid(facultyIdRaw)) {
      res.status(400).json({ error: 'Invalid faculty ID.' });
      return;
    }
    const facultyUser = await findUserById(facultyIdRaw);
    if (!facultyUser || facultyUser.role !== 'faculty') {
      res.status(400).json({ error: 'Selected user is not a faculty guide.' });
      return;
    }
    facultyId = facultyUser.id;
  }

  const updated = await updateProject(projectId, { faculty_id: facultyId });
  res.json({ project: updated });
}
