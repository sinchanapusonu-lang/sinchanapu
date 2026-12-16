import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import {
  countAdmins,
  deleteUser,
  findUserById,
  listProjectsForUser,
  listUsers,
  updateUserRole,
} from '../services/dataService.ts';
import { isValidRole, isValidUuid } from '../utils/validators.ts';

export async function adminListUsers(req: AuthenticatedRequest, res: Response): Promise<void> {
  const role = typeof req.query.role === 'string' ? req.query.role : 'all';
  const search = typeof req.query.search === 'string' ? req.query.search : '';
  const users = await listUsers({ role, search });
  res.json({ users });
}

export async function adminListProjects(req: AuthenticatedRequest, res: Response): Promise<void> {
  const status = typeof req.query.status === 'string' ? req.query.status : 'all';
  const search = typeof req.query.search === 'string' ? req.query.search : '';
  const projects = await listProjectsForUser(req.user!, { status, search });
  res.json({ projects });
}

export async function adminUpdateUserRole(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = String(req.params.id || '');
  if (!isValidUuid(userId)) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }

  const newRole = req.body?.role;
  if (!isValidRole(newRole)) {
    res.status(400).json({ error: 'Role must be student, faculty, or admin.' });
    return;
  }

  const targetUser = await findUserById(userId);
  if (!targetUser) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (targetUser.role === 'admin' && newRole !== 'admin') {
    const adminCount = await countAdmins();
    if (adminCount <= 1) {
      res.status(400).json({ error: 'Cannot demote the only administrator account.' });
      return;
    }
    if (targetUser.id === req.user!.id) {
      res.status(400).json({ error: 'You cannot demote your own administrator account.' });
      return;
    }
  }

  const updated = await updateUserRole(userId, newRole);
  res.json({ user: updated });
}

export async function adminDeleteUser(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = String(req.params.id || '');
  if (!isValidUuid(userId)) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }

  if (userId === req.user!.id) {
    res.status(400).json({ error: 'You cannot delete your own active administrator account.' });
    return;
  }

  await deleteUser(userId);
  res.json({ message: 'User deleted successfully.' });
}
