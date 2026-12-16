import type { NextFunction, Request, Response } from 'express';
import { env, isSupabaseConfigured } from '../config/env.ts';
import { getSupabaseAnon } from '../config/supabase.ts';
import { findUserById, type PublicUser } from '../services/dataService.ts';
import { verifySessionToken } from '../utils/crypto.ts';
import type { UserRole } from '../utils/validators.ts';

export const SESSION_COOKIE_NAME = 'spm_session';

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
  authToken?: string;
}

function isHttpsRequest(req: Request): boolean {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || xfProto.includes('https');
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const secure = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${60 * 60 * 24 * 7}`,
  ];
  if (secure) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const secure = isHttpsRequest(req);
  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (secure) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function verifyCsrfIfCookieAuth(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  if (origin && expectedHost) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === expectedHost) return true;
    } catch {
      return false;
    }
  }
  if (env.appUrl && origin) {
    try {
      if (new URL(origin).origin === new URL(env.appUrl).origin) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const cookieToken =
      typeof req.cookies?.[SESSION_COOKIE_NAME] === 'string'
        ? req.cookies[SESSION_COOKIE_NAME].trim()
        : '';

    const token = bearerToken || cookieToken;
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (!bearerToken && cookieToken && !verifyCsrfIfCookieAuth(req)) {
      res.status(403).json({ error: 'Invalid request origin for cookie-authenticated mutation.' });
      return;
    }

    let userId: string | null = null;

    if (isSupabaseConfigured) {
      const { data, error } = await getSupabaseAnon().auth.getUser(token);
      if (error || !data.user) {
        res.status(401).json({ error: 'Invalid or expired session token.' });
        return;
      }
      userId = data.user.id;
    } else {
      const payload = verifySessionToken(token);
      if (!payload) {
        res.status(401).json({ error: 'Invalid or expired session token.' });
        return;
      }
      userId = payload.sub;
    }

    const user = await findUserById(userId);
    if (!user) {
      res.status(401).json({ error: 'Authenticated user profile not found.' });
      return;
    }

    req.user = user;
    req.authToken = token;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}
