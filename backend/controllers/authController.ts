import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { env, isSupabaseConfigured } from '../config/env.ts';
import {
  clearSessionCookie,
  setSessionCookie,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {
  authenticateWithPassword,
  countAdmins,
  createUserAccount,
} from '../services/dataService.ts';
import { isValidEmail, normalizeText } from '../utils/validators.ts';

export async function getBootstrapStatus(_req: Request, res: Response): Promise<void> {
  const admins = await countAdmins();
  res.json({
    needsAdminSetup: admins === 0,
    requiresSecret: Boolean(env.adminSetupSecret),
    mode: isSupabaseConfigured ? 'supabase' : 'local',
  });
}

export async function setupInitialAdmin(req: Request, res: Response): Promise<void> {
  const admins = await countAdmins();
  if (admins > 0) {
    res.status(409).json({ error: 'An administrator account has already been configured.' });
    return;
  }

  if (env.adminSetupSecret) {
    const provided = typeof req.body?.setupSecret === 'string' ? req.body.setupSecret : '';
    const a = Buffer.from(provided);
    const b = Buffer.from(env.adminSetupSecret);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(403).json({ error: 'Invalid administrator setup secret.' });
      return;
    }
  }

  const fullName = normalizeText(req.body?.full_name, 120);
  const email = normalizeText(req.body?.email, 254).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const { user, token } = await createUserAccount({
    full_name: fullName,
    email,
    password,
    role: 'admin',
  });

  setSessionCookie(req, res, token);
  res.status(201).json({ user, token });
}

export async function register(req: Request, res: Response): Promise<void> {
  const fullName = normalizeText(req.body?.full_name, 120);
  const email = normalizeText(req.body?.email, 254).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const requestedRole = typeof req.body?.role === 'string' ? req.body.role : 'student';

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }
  if (requestedRole === 'admin') {
    res.status(403).json({ error: 'Administrator accounts cannot be self-registered.' });
    return;
  }
  if (requestedRole !== 'student' && requestedRole !== 'faculty') {
    res.status(400).json({ error: 'Role must be either student or faculty.' });
    return;
  }

  const { user, token } = await createUserAccount({
    full_name: fullName,
    email,
    password,
    role: requestedRole,
  });

  setSessionCookie(req, res, token);
  res.status(201).json({ user, token });
}

export async function login(req: Request, res: Response): Promise<void> {
  const email = normalizeText(req.body?.email, 254).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!isValidEmail(email) || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const { user, token } = await authenticateWithPassword(email, password);
  setSessionCookie(req, res, token);
  res.json({ user, token });
}

export async function logout(req: Request, res: Response): Promise<void> {
  clearSessionCookie(req, res);
  res.json({ message: 'Signed out successfully.' });
}

export async function getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  res.json({
    user: req.user,
    token: req.authToken,
  });
}
