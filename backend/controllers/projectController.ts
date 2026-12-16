import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import {
  canUserAccessProject,
  createProject,
  deleteProject,
  findUserById,
  getDashboardSummary,
  getProjectById,
  getProjectTeam,
  isStudentMemberOfProject,
  listProjectDocuments,
  listProjectFeedback,
  listProjectsForUser,
  updateProject,
} from '../services/dataService.ts';
import {
  clampProgress,
  isValidDateString,
  isValidStatus,
  isValidUuid,
  normalizeText,
  type ProjectStatus,
} from '../utils/validators.ts';

const STUDENT_ALLOWED_STATUSES: readonly ProjectStatus[] = ['Not Started', 'In Progress', 'Submitted'];

export async function getDashboard(req: AuthenticatedRequest, res: Response): Promise<void> {
  const summary = await getDashboardSummary(req.user!);
  res.json(summary);
}

export async function listProjects(req: AuthenticatedRequest, res: Response): Promise<void> {
  const status = typeof req.query.status === 'string' ? req.query.status : 'all';
  const search = typeof req.query.search === 'string' ? req.query.search : '';
  const projects = await listProjectsForUser(req.user!, { status, search });
  res.json({ projects });
}

export async function getProject(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = String(req.params.id || '');
  if (!isValidUuid(id)) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }

  const project = await getProjectById(id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const allowed = await canUserAccessProject(project, req.user!);
  if (!allowed) {
    res.status(403).json({ error: 'You do not have access to this project.' });
    return;
  }

  const [team, documents, feedback] = await Promise.all([
    getProjectTeam(id),
    listProjectDocuments(id),
    listProjectFeedback(id),
  ]);

  res.json({ project, team, documents, feedback });
}

export async function createNewProject(req: AuthenticatedRequest, res: Response): Promise<void> {
  const title = normalizeText(req.body?.title, 180);
  const description = normalizeText(req.body?.description, 4000);
  const domain = normalizeText(req.body?.domain, 120);
  const deadlineRaw = req.body?.deadline;
  const memberIdsRaw = Array.isArray(req.body?.memberIds) ? req.body.memberIds : [];

  if (title.length < 3) {
    res.status(400).json({ error: 'Project title must be at least 3 characters.' });
    return;
  }
  if (domain.length < 2) {
    res.status(400).json({ error: 'Academic domain or department is required.' });
    return;
  }

  let deadline: string | null = null;
  if (deadlineRaw !== undefined && deadlineRaw !== null && deadlineRaw !== '') {
    if (!isValidDateString(deadlineRaw)) {
      res.status(400).json({ error: 'Deadline must be a valid YYYY-MM-DD date.' });
      return;
    }
    deadline = deadlineRaw;
  }

  const memberIds = memberIdsRaw.filter((id: unknown): id is string => isValidUuid(id));

  const project = await createProject({
    title,
    description,
    domain,
    deadline,
    created_by: req.user!.id,
    creatorRole: req.user!.role,
    memberIds,
  });

  res.status(201).json({ project });
}

export async function updateExistingProject(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = String(req.params.id || '');
  if (!isValidUuid(id)) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }

  const project = await getProjectById(id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const user = req.user!;
  const updates: Parameters<typeof updateProject>[1] = {};

  if (user.role === 'student') {
    const isMember = await isStudentMemberOfProject(id, user.id);
    if (!isMember) {
      res.status(403).json({ error: 'You are not a member of this project.' });
      return;
    }

    if (req.body?.faculty_id !== undefined) {
      res.status(403).json({ error: 'Students cannot assign or change faculty guides.' });
      return;
    }
    if (req.body?.title !== undefined) {
      const title = normalizeText(req.body.title, 180);
      if (title.length < 3) {
        res.status(400).json({ error: 'Project title must be at least 3 characters.' });
        return;
      }
      updates.title = title;
    }
    if (req.body?.description !== undefined) {
      updates.description = normalizeText(req.body.description, 4000);
    }
    if (req.body?.domain !== undefined) {
      const domain = normalizeText(req.body.domain, 120);
      if (domain.length < 2) {
        res.status(400).json({ error: 'Domain must be at least 2 characters.' });
        return;
      }
      updates.domain = domain;
    }
    if (req.body?.deadline !== undefined) {
      if (req.body.deadline === null || req.body.deadline === '') {
        updates.deadline = null;
      } else if (isValidDateString(req.body.deadline)) {
        updates.deadline = req.body.deadline;
      } else {
        res.status(400).json({ error: 'Deadline must be a valid YYYY-MM-DD date.' });
        return;
      }
    }
    if (req.body?.progress !== undefined) {
      const progress = clampProgress(req.body.progress);
      if (progress === null) {
        res.status(400).json({ error: 'Progress must be a number between 0 and 100.' });
        return;
      }
      updates.progress = progress;
    }
    if (req.body?.status !== undefined) {
      if (!isValidStatus(req.body.status)) {
        res.status(400).json({ error: 'Invalid project status.' });
        return;
      }
      if (!STUDENT_ALLOWED_STATUSES.includes(req.body.status)) {
        res.status(403).json({
          error: 'Only assigned faculty or administrators can mark a project Under Review or Completed.',
        });
        return;
      }
      updates.status = req.body.status;
    }
  } else if (user.role === 'faculty') {
    if (project.faculty_id !== user.id) {
      res.status(403).json({ error: 'You are not assigned as the guide for this project.' });
      return;
    }
    if (req.body?.status !== undefined) {
      if (!isValidStatus(req.body.status)) {
        res.status(400).json({ error: 'Invalid project status.' });
        return;
      }
      updates.status = req.body.status;
    }
    if (req.body?.progress !== undefined) {
      const progress = clampProgress(req.body.progress);
      if (progress === null) {
        res.status(400).json({ error: 'Progress must be a number between 0 and 100.' });
        return;
      }
      updates.progress = progress;
    }
  } else if (user.role === 'admin') {
    if (req.body?.title !== undefined) {
      const title = normalizeText(req.body.title, 180);
      if (title.length < 3) {
        res.status(400).json({ error: 'Project title must be at least 3 characters.' });
        return;
      }
      updates.title = title;
    }
    if (req.body?.description !== undefined) {
      updates.description = normalizeText(req.body.description, 4000);
    }
    if (req.body?.domain !== undefined) {
      const domain = normalizeText(req.body.domain, 120);
      if (domain.length < 2) {
        res.status(400).json({ error: 'Domain must be at least 2 characters.' });
        return;
      }
      updates.domain = domain;
    }
    if (req.body?.deadline !== undefined) {
      if (req.body.deadline === null || req.body.deadline === '') {
        updates.deadline = null;
      } else if (isValidDateString(req.body.deadline)) {
        updates.deadline = req.body.deadline;
      } else {
        res.status(400).json({ error: 'Deadline must be a valid YYYY-MM-DD date.' });
        return;
      }
    }
    if (req.body?.progress !== undefined) {
      const progress = clampProgress(req.body.progress);
      if (progress === null) {
        res.status(400).json({ error: 'Progress must be a number between 0 and 100.' });
        return;
      }
      updates.progress = progress;
    }
    if (req.body?.status !== undefined) {
      if (!isValidStatus(req.body.status)) {
        res.status(400).json({ error: 'Invalid project status.' });
        return;
      }
      updates.status = req.body.status;
    }
    if (req.body?.faculty_id !== undefined) {
      if (req.body.faculty_id === null || req.body.faculty_id === '') {
        updates.faculty_id = null;
      } else if (isValidUuid(req.body.faculty_id)) {
        const facultyUser = await findUserById(req.body.faculty_id);
        if (!facultyUser || facultyUser.role !== 'faculty') {
          res.status(400).json({ error: 'Selected user is not a faculty member.' });
          return;
        }
        updates.faculty_id = facultyUser.id;
      } else {
        res.status(400).json({ error: 'Invalid faculty ID.' });
        return;
      }
    }
  }

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: 'No permitted updates were provided.' });
    return;
  }

  const updated = await updateProject(id, updates);
  res.json({ project: updated });
}

export async function deleteExistingProject(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = String(req.params.id || '');
  if (!isValidUuid(id)) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }

  const project = await getProjectById(id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  if (req.user!.role !== 'admin' && project.created_by !== req.user!.id) {
    res.status(403).json({ error: 'Only the project creator or an administrator can delete this project.' });
    return;
  }

  await deleteProject(id);
  res.json({ message: 'Project deleted successfully.' });
}
