import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import {
  addTeamMember,
  canUserAccessProject,
  findUserByEmail,
  getProjectById,
  getProjectTeam,
  isStudentMemberOfProject,
  listUsers,
  removeTeamMember,
} from '../services/dataService.ts';
import { isValidEmail, isValidUuid } from '../utils/validators.ts';

export async function listStudentsDirectory(req: AuthenticatedRequest, res: Response): Promise<void> {
  const search = typeof req.query.search === 'string' ? req.query.search : '';
  const students = await listUsers({ role: 'student', search });
  res.json({ students });
}

export async function getTeam(req: AuthenticatedRequest, res: Response): Promise<void> {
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
    res.status(403).json({ error: 'You do not have access to this project team.' });
    return;
  }

  const team = await getProjectTeam(projectId);
  res.json({ team });
}

export async function addMemberToTeam(req: AuthenticatedRequest, res: Response): Promise<void> {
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

  const isAllowed =
    req.user!.role === 'admin' ||
    (req.user!.role === 'student' && (await isStudentMemberOfProject(projectId, req.user!.id)));
  if (!isAllowed) {
    res.status(403).json({ error: 'Only project team members or administrators can add teammates.' });
    return;
  }

  let targetStudentId = typeof req.body?.student_id === 'string' ? req.body.student_id.trim() : '';
  if (!targetStudentId && typeof req.body?.email === 'string') {
    const email = req.body.email.trim().toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid student email address.' });
      return;
    }
    const found = await findUserByEmail(email);
    if (!found) {
      res.status(404).json({ error: 'No registered user found with that email.' });
      return;
    }
    targetStudentId = found.id;
  }

  if (!isValidUuid(targetStudentId)) {
    res.status(400).json({ error: 'Please select a valid student to add.' });
    return;
  }

  const team = await addTeamMember(projectId, targetStudentId);
  res.status(201).json({ team });
}

export async function removeMemberFromTeam(req: AuthenticatedRequest, res: Response): Promise<void> {
  const projectId = String(req.params.id || '');
  const studentId = String(req.params.studentId || '');
  if (!isValidUuid(projectId) || !isValidUuid(studentId)) {
    res.status(400).json({ error: 'Invalid project or student ID.' });
    return;
  }

  const project = await getProjectById(projectId);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const isAllowed =
    req.user!.role === 'admin' ||
    (req.user!.role === 'student' && (await isStudentMemberOfProject(projectId, req.user!.id)));
  if (!isAllowed) {
    res.status(403).json({ error: 'Only project team members or administrators can remove teammates.' });
    return;
  }

  const team = await removeTeamMember(projectId, studentId);
  res.json({ team });
}
