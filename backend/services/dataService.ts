import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env, isSupabaseConfigured } from '../config/env.ts';
import { getSqliteDb } from '../config/sqlite.ts';
import { getSupabaseAdmin, getSupabaseAnon } from '../config/supabase.ts';
import {
  hashPassword,
  resolveSafeUploadPath,
  sanitizeFileName,
  signSessionToken,
  verifyPassword,
} from '../utils/crypto.ts';
import type { ProjectStatus, UserRole } from '../utils/validators.ts';

export interface PublicUser {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface ProjectRecord {
  id: string;
  title: string;
  description: string;
  domain: string;
  status: ProjectStatus;
  progress: number;
  created_by: string;
  faculty_id: string | null;
  deadline: string | null;
  created_at: string;
  updated_at: string;
  creator_name?: string;
  creator_email?: string;
  faculty_name?: string | null;
  faculty_email?: string | null;
  team_count?: number;
  document_count?: number;
  feedback_count?: number;
}

export interface TeamMemberRecord {
  id: string;
  project_id: string;
  student_id: string;
  joined_at: string;
  full_name: string;
  email: string;
  role: UserRole;
}

export interface DocumentRecord {
  id: string;
  project_id: string;
  project_title?: string;
  uploaded_by: string;
  uploader_name?: string;
  file_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  uploaded_at: string;
}

export interface FeedbackRecord {
  id: string;
  project_id: string;
  project_title?: string;
  faculty_id: string;
  faculty_name?: string;
  faculty_email?: string;
  comments: string;
  created_at: string;
}

export interface ActivityItem {
  id: string;
  type: 'project' | 'document' | 'feedback' | 'team' | 'user';
  title: string;
  detail: string;
  project_id?: string;
  timestamp: string;
}

function toPublicUser(row: Record<string, unknown>): PublicUser {
  return {
    id: String(row.id),
    full_name: String(row.full_name),
    email: String(row.email),
    role: String(row.role) as UserRole,
    created_at: String(row.created_at),
  };
}

// =============================================================================
// USERS & AUTHENTICATION
// =============================================================================

export async function countAdmins(): Promise<number> {
  if (isSupabaseConfigured) {
    const { count, error } = await getSupabaseAdmin()
      .from('users')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'admin');
    if (error) throw new Error(error.message);
    return count || 0;
  }
  const db = getSqliteDb();
  const row = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'").get() as { cnt: number };
  return Number(row?.cnt || 0);
}

export async function findUserById(id: string): Promise<PublicUser | null> {
  if (isSupabaseConfigured) {
    const { data, error } = await getSupabaseAdmin()
      .from('users')
      .select('id, full_name, email, role, created_at')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? toPublicUser(data) : null;
  }
  const db = getSqliteDb();
  const row = db
    .prepare('SELECT id, full_name, email, role, created_at FROM users WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? toPublicUser(row) : null;
}

export async function findUserByEmail(email: string): Promise<PublicUser | null> {
  const normalized = email.trim().toLowerCase();
  if (isSupabaseConfigured) {
    const { data, error } = await getSupabaseAdmin()
      .from('users')
      .select('id, full_name, email, role, created_at')
      .eq('email', normalized)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? toPublicUser(data) : null;
  }
  const db = getSqliteDb();
  const row = db
    .prepare('SELECT id, full_name, email, role, created_at FROM users WHERE LOWER(email) = ?')
    .get(normalized) as Record<string, unknown> | undefined;
  return row ? toPublicUser(row) : null;
}

export async function createUserAccount(input: {
  full_name: string;
  email: string;
  password: string;
  role: UserRole;
}): Promise<{ user: PublicUser; token: string }> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await findUserByEmail(normalizedEmail);
  if (existing) {
    throw Object.assign(new Error('An account with this email already exists.'), { status: 409 });
  }

  if (isSupabaseConfigured) {
    const admin = getSupabaseAdmin();
    const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
      email: normalizedEmail,
      password: input.password,
      email_confirm: true,
      user_metadata: {
        full_name: input.full_name.trim(),
        role: input.role,
      },
    });
    if (authErr || !createdAuth.user) {
      throw Object.assign(new Error(authErr?.message || 'Unable to create auth account.'), { status: 400 });
    }

    const { data: profile, error: profileErr } = await admin
      .from('users')
      .insert({
        id: createdAuth.user.id,
        full_name: input.full_name.trim(),
        email: normalizedEmail,
        role: input.role,
      })
      .select('id, full_name, email, role, created_at')
      .single();

    if (profileErr || !profile) {
      await admin.auth.admin.deleteUser(createdAuth.user.id);
      throw Object.assign(new Error(profileErr?.message || 'Unable to create user profile.'), { status: 400 });
    }

    const { data: signInData, error: signInErr } = await getSupabaseAnon().auth.signInWithPassword({
      email: normalizedEmail,
      password: input.password,
    });
    if (signInErr || !signInData.session) {
      throw Object.assign(new Error('Account created, please log in.'), { status: 201 });
    }

    return {
      user: toPublicUser(profile),
      token: signInData.session.access_token,
    };
  }

  const db = getSqliteDb();
  const id = crypto.randomUUID();
  const passwordHash = hashPassword(input.password);
  const now = new Date().toISOString();

  db.prepare(
    'INSERT INTO users (id, full_name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, input.full_name.trim(), normalizedEmail, passwordHash, input.role, now);

  const user: PublicUser = {
    id,
    full_name: input.full_name.trim(),
    email: normalizedEmail,
    role: input.role,
    created_at: now,
  };
  const token = signSessionToken(user.id, user.role);
  return { user, token };
}

export async function authenticateWithPassword(
  email: string,
  password: string
): Promise<{ user: PublicUser; token: string }> {
  const normalizedEmail = email.trim().toLowerCase();

  if (isSupabaseConfigured) {
    const { data, error } = await getSupabaseAnon().auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error || !data.user || !data.session) {
      throw Object.assign(new Error('Invalid email or password.'), { status: 401 });
    }
    const profile = await findUserById(data.user.id);
    if (!profile) {
      throw Object.assign(new Error('User profile not found.'), { status: 404 });
    }
    return { user: profile, token: data.session.access_token };
  }

  const db = getSqliteDb();
  const row = db
    .prepare('SELECT id, full_name, email, password_hash, role, created_at FROM users WHERE LOWER(email) = ?')
    .get(normalizedEmail) as (Record<string, unknown> & { password_hash: string }) | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    throw Object.assign(new Error('Invalid email or password.'), { status: 401 });
  }

  const user = toPublicUser(row);
  const token = signSessionToken(user.id, user.role);
  return { user, token };
}

export async function listUsers(filters?: { role?: string; search?: string }): Promise<PublicUser[]> {
  if (isSupabaseConfigured) {
    let query = getSupabaseAdmin()
      .from('users')
      .select('id, full_name, email, role, created_at')
      .order('created_at', { ascending: false });

    if (filters?.role && filters.role !== 'all') {
      query = query.eq('role', filters.role);
    }
    if (filters?.search) {
      const q = filters.search.trim();
      if (q) {
        query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%`);
      }
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []).map((row) => toPublicUser(row));
  }

  const db = getSqliteDb();
  const clauses: string[] = [];
  const params: string[] = [];

  if (filters?.role && filters.role !== 'all') {
    clauses.push('role = ?');
    params.push(filters.role);
  }
  if (filters?.search && filters.search.trim()) {
    clauses.push('(LOWER(full_name) LIKE ? OR LOWER(email) LIKE ?)');
    const pattern = `%${filters.search.trim().toLowerCase()}%`;
    params.push(pattern, pattern);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT id, full_name, email, role, created_at FROM users ${where} ORDER BY created_at DESC`)
    .all(...params) as Record<string, unknown>[];
  return rows.map(toPublicUser);
}

export async function updateUserRole(userId: string, role: UserRole): Promise<PublicUser> {
  if (isSupabaseConfigured) {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from('users')
      .update({ role })
      .eq('id', userId)
      .select('id, full_name, email, role, created_at')
      .single();
    if (error || !data) throw Object.assign(new Error(error?.message || 'User not found.'), { status: 404 });
    await admin.auth.admin.updateUserById(userId, { user_metadata: { role } });
    return toPublicUser(data);
  }

  const db = getSqliteDb();
  const result = db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, userId);
  if (result.changes === 0) {
    throw Object.assign(new Error('User not found.'), { status: 404 });
  }
  const updated = await findUserById(userId);
  if (!updated) throw Object.assign(new Error('User not found.'), { status: 404 });
  return updated;
}

export async function deleteUser(userId: string): Promise<void> {
  if (isSupabaseConfigured) {
    const admin = getSupabaseAdmin();
    const { error } = await admin.from('users').delete().eq('id', userId);
    if (error) throw new Error(error.message);
    await admin.auth.admin.deleteUser(userId);
    return;
  }

  const db = getSqliteDb();
  const result = db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  if (result.changes === 0) {
    throw Object.assign(new Error('User not found.'), { status: 404 });
  }
}

// =============================================================================
// PROJECTS
// =============================================================================

async function enrichProjects(projects: Record<string, unknown>[]): Promise<ProjectRecord[]> {
  if (projects.length === 0) return [];

  if (isSupabaseConfigured) {
    const admin = getSupabaseAdmin();
    const projectIds = projects.map((p) => String(p.id));
    const userIds = Array.from(
      new Set(
        projects.flatMap((p) => [String(p.created_by), p.faculty_id ? String(p.faculty_id) : '']).filter(Boolean)
      )
    );

    const [usersRes, teamsRes, docsRes, fbRes] = await Promise.all([
      userIds.length
        ? admin.from('users').select('id, full_name, email').in('id', userIds)
        : Promise.resolve({ data: [], error: null }),
      admin.from('teams').select('project_id').in('project_id', projectIds),
      admin.from('documents').select('project_id').in('project_id', projectIds),
      admin.from('feedback').select('project_id').in('project_id', projectIds),
    ]);

    const userMap = new Map<string, { full_name: string; email: string }>();
    for (const u of usersRes.data || []) {
      userMap.set(String(u.id), { full_name: String(u.full_name), email: String(u.email) });
    }

    const teamCounts = new Map<string, number>();
    for (const t of teamsRes.data || []) {
      const pid = String(t.project_id);
      teamCounts.set(pid, (teamCounts.get(pid) || 0) + 1);
    }

    const docCounts = new Map<string, number>();
    for (const d of docsRes.data || []) {
      const pid = String(d.project_id);
      docCounts.set(pid, (docCounts.get(pid) || 0) + 1);
    }

    const fbCounts = new Map<string, number>();
    for (const f of fbRes.data || []) {
      const pid = String(f.project_id);
      fbCounts.set(pid, (fbCounts.get(pid) || 0) + 1);
    }

    return projects.map((p) => {
      const id = String(p.id);
      const creator = userMap.get(String(p.created_by));
      const faculty = p.faculty_id ? userMap.get(String(p.faculty_id)) : undefined;
      return {
        id,
        title: String(p.title),
        description: String(p.description || ''),
        domain: String(p.domain),
        status: String(p.status) as ProjectStatus,
        progress: Number(p.progress || 0),
        created_by: String(p.created_by),
        faculty_id: p.faculty_id ? String(p.faculty_id) : null,
        deadline: p.deadline ? String(p.deadline) : null,
        created_at: String(p.created_at),
        updated_at: String(p.updated_at),
        creator_name: creator?.full_name || 'Unknown',
        creator_email: creator?.email || '',
        faculty_name: faculty?.full_name || null,
        faculty_email: faculty?.email || null,
        team_count: teamCounts.get(id) || 0,
        document_count: docCounts.get(id) || 0,
        feedback_count: fbCounts.get(id) || 0,
      };
    });
  }

  return projects.map((p) => ({
    id: String(p.id),
    title: String(p.title),
    description: String(p.description || ''),
    domain: String(p.domain),
    status: String(p.status) as ProjectStatus,
    progress: Number(p.progress || 0),
    created_by: String(p.created_by),
    faculty_id: p.faculty_id ? String(p.faculty_id) : null,
    deadline: p.deadline ? String(p.deadline) : null,
    created_at: String(p.created_at),
    updated_at: String(p.updated_at),
    creator_name: p.creator_name ? String(p.creator_name) : 'Unknown',
    creator_email: p.creator_email ? String(p.creator_email) : '',
    faculty_name: p.faculty_name ? String(p.faculty_name) : null,
    faculty_email: p.faculty_email ? String(p.faculty_email) : null,
    team_count: Number(p.team_count || 0),
    document_count: Number(p.document_count || 0),
    feedback_count: Number(p.feedback_count || 0),
  }));
}

export async function listProjectsForUser(
  user: PublicUser,
  filters?: { status?: string; search?: string }
): Promise<ProjectRecord[]> {
  if (isSupabaseConfigured) {
    const admin = getSupabaseAdmin();
    let projectIdsFilter: string[] | null = null;

    if (user.role === 'student') {
      const { data: teamRows, error: tErr } = await admin
        .from('teams')
        .select('project_id')
        .eq('student_id', user.id);
      if (tErr) throw new Error(tErr.message);
      const teamIds = (teamRows || []).map((t) => String(t.project_id));
      const { data: createdRows, error: cErr } = await admin
        .from('projects')
        .select('id')
        .eq('created_by', user.id);
      if (cErr) throw new Error(cErr.message);
      const createdIds = (createdRows || []).map((c) => String(c.id));
      projectIdsFilter = Array.from(new Set([...teamIds, ...createdIds]));
      if (projectIdsFilter.length === 0) return [];
    }

    let query = admin.from('projects').select('*').order('updated_at', { ascending: false });
    if (user.role === 'faculty') {
      query = query.eq('faculty_id', user.id);
    } else if (user.role === 'student' && projectIdsFilter) {
      query = query.in('id', projectIdsFilter);
    }

    if (filters?.status && filters.status !== 'all') {
      query = query.eq('status', filters.status);
    }
    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim();
      query = query.or(`title.ilike.%${q}%,domain.ilike.%${q}%,description.ilike.%${q}%`);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return enrichProjects((data || []) as Record<string, unknown>[]);
  }

  const db = getSqliteDb();
  const clauses: string[] = [];
  const params: string[] = [];

  if (user.role === 'faculty') {
    clauses.push('p.faculty_id = ?');
    params.push(user.id);
  } else if (user.role === 'student') {
    clauses.push('(p.created_by = ? OR EXISTS (SELECT 1 FROM teams t WHERE t.project_id = p.id AND t.student_id = ?))');
    params.push(user.id, user.id);
  }

  if (filters?.status && filters.status !== 'all') {
    clauses.push('p.status = ?');
    params.push(filters.status);
  }
  if (filters?.search && filters.search.trim()) {
    clauses.push('(LOWER(p.title) LIKE ? OR LOWER(p.domain) LIKE ? OR LOWER(p.description) LIKE ?)');
    const pattern = `%${filters.search.trim().toLowerCase()}%`;
    params.push(pattern, pattern, pattern);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT
         p.*,
         cu.full_name AS creator_name,
         cu.email AS creator_email,
         fu.full_name AS faculty_name,
         fu.email AS faculty_email,
         (SELECT COUNT(*) FROM teams t WHERE t.project_id = p.id) AS team_count,
         (SELECT COUNT(*) FROM documents d WHERE d.project_id = p.id) AS document_count,
         (SELECT COUNT(*) FROM feedback f WHERE f.project_id = p.id) AS feedback_count
       FROM projects p
       LEFT JOIN users cu ON cu.id = p.created_by
       LEFT JOIN users fu ON fu.id = p.faculty_id
       ${where}
       ORDER BY p.updated_at DESC`
    )
    .all(...params) as Record<string, unknown>[];

  return enrichProjects(rows);
}

export async function getProjectById(projectId: string): Promise<ProjectRecord | null> {
  if (isSupabaseConfigured) {
    const { data, error } = await getSupabaseAdmin()
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    const enriched = await enrichProjects([data as Record<string, unknown>]);
    return enriched[0] || null;
  }

  const db = getSqliteDb();
  const row = db
    .prepare(
      `SELECT
         p.*,
         cu.full_name AS creator_name,
         cu.email AS creator_email,
         fu.full_name AS faculty_name,
         fu.email AS faculty_email,
         (SELECT COUNT(*) FROM teams t WHERE t.project_id = p.id) AS team_count,
         (SELECT COUNT(*) FROM documents d WHERE d.project_id = p.id) AS document_count,
         (SELECT COUNT(*) FROM feedback f WHERE f.project_id = p.id) AS feedback_count
       FROM projects p
       LEFT JOIN users cu ON cu.id = p.created_by
       LEFT JOIN users fu ON fu.id = p.faculty_id
       WHERE p.id = ?`
    )
    .get(projectId) as Record<string, unknown> | undefined;

  if (!row) return null;
  const enriched = await enrichProjects([row]);
  return enriched[0] || null;
}

export async function isStudentMemberOfProject(projectId: string, userId: string): Promise<boolean> {
  if (isSupabaseConfigured) {
    const admin = getSupabaseAdmin();
    const { data: proj } = await admin
      .from('projects')
      .select('created_by')
      .eq('id', projectId)
      .maybeSingle();
    if (proj && String(proj.created_by) === userId) return true;
    const { data: member } = await admin
      .from('teams')
      .select('id')
      .eq('project_id', projectId)
      .eq('student_id', userId)
      .maybeSingle();
    return Boolean(member);
  }

  const db = getSqliteDb();
  const row = db
    .prepare(
      `SELECT 1 AS found FROM projects p
       WHERE p.id = ? AND (
         p.created_by = ? OR EXISTS (SELECT 1 FROM teams t WHERE t.project_id = p.id AND t.student_id = ?)
       )`
    )
    .get(projectId, userId, userId);
  return Boolean(row);
}

export async function canUserAccessProject(project: ProjectRecord, user: PublicUser): Promise<boolean> {
  if (user.role === 'admin') return true;
  if (user.role === 'faculty') return project.faculty_id === user.id;
  return isStudentMemberOfProject(project.id, user.id);
}

export async function createProject(input: {
  title: string;
  description: string;
  domain: string;
  deadline: string | null;
  created_by: string;
  creatorRole: UserRole;
  memberIds?: string[];
}): Promise<ProjectRecord> {
  if (isSupabaseConfigured) {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from('projects')
      .insert({
        title: input.title,
        description: input.description,
        domain: input.domain,
        deadline: input.deadline,
        created_by: input.created_by,
        status: 'Not Started',
        progress: 0,
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'Failed to create project.');

    if (input.creatorRole === 'student') {
      await admin
        .from('teams')
        .upsert({ project_id: data.id, student_id: input.created_by }, { onConflict: 'project_id,student_id' });
    }

    if (input.memberIds && input.memberIds.length > 0) {
      const { data: validStudents } = await admin
        .from('users')
        .select('id')
        .in('id', input.memberIds)
        .eq('role', 'student');
      for (const s of validStudents || []) {
        await admin
          .from('teams')
          .upsert({ project_id: data.id, student_id: s.id }, { onConflict: 'project_id,student_id' });
      }
    }

    const created = await getProjectById(String(data.id));
    if (!created) throw new Error('Project created but could not be loaded.');
    return created;
  }

  const db = getSqliteDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO projects (id, title, description, domain, status, progress, created_by, faculty_id, deadline, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'Not Started', 0, ?, NULL, ?, ?, ?)`
  ).run(id, input.title, input.description, input.domain, input.created_by, input.deadline, now, now);

  if (input.creatorRole === 'student') {
    db.prepare(
      'INSERT OR IGNORE INTO teams (id, project_id, student_id, joined_at) VALUES (?, ?, ?, ?)'
    ).run(crypto.randomUUID(), id, input.created_by, now);
  }

  if (input.memberIds && input.memberIds.length > 0) {
    const checkStudent = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'student'");
    const insertMember = db.prepare(
      'INSERT OR IGNORE INTO teams (id, project_id, student_id, joined_at) VALUES (?, ?, ?, ?)'
    );
    for (const memberId of input.memberIds) {
      if (checkStudent.get(memberId)) {
        insertMember.run(crypto.randomUUID(), id, memberId, now);
      }
    }
  }

  const created = await getProjectById(id);
  if (!created) throw new Error('Project created but could not be loaded.');
  return created;
}

export async function updateProject(
  projectId: string,
  updates: Partial<{
    title: string;
    description: string;
    domain: string;
    status: ProjectStatus;
    progress: number;
    deadline: string | null;
    faculty_id: string | null;
  }>
): Promise<ProjectRecord> {
  if (isSupabaseConfigured) {
    const { data, error } = await getSupabaseAdmin()
      .from('projects')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', projectId)
      .select('id')
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw Object.assign(new Error('Project not found.'), { status: 404 });
    const updated = await getProjectById(projectId);
    if (!updated) throw Object.assign(new Error('Project not found.'), { status: 404 });
    return updated;
  }

  const db = getSqliteDb();
  const fields: string[] = [];
  const params: (string | number | null)[] = [];

  if (updates.title !== undefined) {
    fields.push('title = ?');
    params.push(updates.title);
  }
  if (updates.description !== undefined) {
    fields.push('description = ?');
    params.push(updates.description);
  }
  if (updates.domain !== undefined) {
    fields.push('domain = ?');
    params.push(updates.domain);
  }
  if (updates.status !== undefined) {
    fields.push('status = ?');
    params.push(updates.status);
  }
  if (updates.progress !== undefined) {
    fields.push('progress = ?');
    params.push(updates.progress);
  }
  if (updates.deadline !== undefined) {
    fields.push('deadline = ?');
    params.push(updates.deadline);
  }
  if (updates.faculty_id !== undefined) {
    fields.push('faculty_id = ?');
    params.push(updates.faculty_id);
  }

  fields.push('updated_at = ?');
  params.push(new Date().toISOString());
  params.push(projectId);

  const result = db.prepare(`UPDATE projects SET ${fields.join(', ')} WHERE id = ?`).run(...params);
  if (result.changes === 0) {
    throw Object.assign(new Error('Project not found.'), { status: 404 });
  }
  const updated = await getProjectById(projectId);
  if (!updated) throw Object.assign(new Error('Project not found.'), { status: 404 });
  return updated;
}

export async function deleteProject(projectId: string): Promise<void> {
  const docs = await listProjectDocuments(projectId);
  for (const doc of docs) {
    await removeStoredFile(doc.file_path).catch(() => {});
  }

  if (isSupabaseConfigured) {
    const { error } = await getSupabaseAdmin().from('projects').delete().eq('id', projectId);
    if (error) throw new Error(error.message);
    return;
  }

  const db = getSqliteDb();
  const result = db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
  if (result.changes === 0) {
    throw Object.assign(new Error('Project not found.'), { status: 404 });
  }
}

// =============================================================================
// TEAMS
// =============================================================================

export async function getProjectTeam(projectId: string): Promise<TeamMemberRecord[]> {
  if (isSupabaseConfigured) {
    const admin = getSupabaseAdmin();
    const { data: teamRows, error } = await admin
      .from('teams')
      .select('id, project_id, student_id, joined_at')
      .eq('project_id', projectId)
      .order('joined_at', { ascending: true });
    if (error) throw new Error(error.message);
    if (!teamRows || teamRows.length === 0) return [];

    const studentIds = teamRows.map((t) => String(t.student_id));
    const { data: users } = await admin
      .from('users')
      .select('id, full_name, email, role')
      .in('id', studentIds);

    const userMap = new Map<string, Record<string, unknown>>();
    for (const u of users || []) {
      userMap.set(String(u.id), u as Record<string, unknown>);
    }

    return teamRows.map((t) => {
      const u = userMap.get(String(t.student_id));
      return {
        id: String(t.id),
        project_id: String(t.project_id),
        student_id: String(t.student_id),
        joined_at: String(t.joined_at),
        full_name: u ? String(u.full_name) : 'Student',
        email: u ? String(u.email) : '',
        role: (u ? String(u.role) : 'student') as UserRole,
      };
    });
  }

  const db = getSqliteDb();
  const rows = db
    .prepare(
      `SELECT t.id, t.project_id, t.student_id, t.joined_at, u.full_name, u.email, u.role
       FROM teams t
       JOIN users u ON u.id = t.student_id
       WHERE t.project_id = ?
       ORDER BY t.joined_at ASC`
    )
    .all(projectId) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    project_id: String(r.project_id),
    student_id: String(r.student_id),
    joined_at: String(r.joined_at),
    full_name: String(r.full_name),
    email: String(r.email),
    role: String(r.role) as UserRole,
  }));
}

export async function addTeamMember(projectId: string, studentId: string): Promise<TeamMemberRecord[]> {
  const targetUser = await findUserById(studentId);
  if (!targetUser) {
    throw Object.assign(new Error('Student account not found.'), { status: 404 });
  }
  if (targetUser.role !== 'student') {
    throw Object.assign(new Error('Only users with the student role can be added to project teams.'), {
      status: 400,
    });
  }

  if (isSupabaseConfigured) {
    const { error } = await getSupabaseAdmin()
      .from('teams')
      .upsert({ project_id: projectId, student_id: studentId }, { onConflict: 'project_id,student_id' });
    if (error) throw new Error(error.message);
    return getProjectTeam(projectId);
  }

  const db = getSqliteDb();
  db.prepare(
    'INSERT OR IGNORE INTO teams (id, project_id, student_id, joined_at) VALUES (?, ?, ?, ?)'
  ).run(crypto.randomUUID(), projectId, studentId, new Date().toISOString());

  return getProjectTeam(projectId);
}

export async function removeTeamMember(projectId: string, studentId: string): Promise<TeamMemberRecord[]> {
  const project = await getProjectById(projectId);
  if (!project) {
    throw Object.assign(new Error('Project not found.'), { status: 404 });
  }
  if (project.created_by === studentId) {
    throw Object.assign(new Error('The project creator cannot be removed from the team.'), { status: 400 });
  }

  if (isSupabaseConfigured) {
    const { error } = await getSupabaseAdmin()
      .from('teams')
      .delete()
      .eq('project_id', projectId)
      .eq('student_id', studentId);
    if (error) throw new Error(error.message);
    return getProjectTeam(projectId);
  }

  const db = getSqliteDb();
  db.prepare('DELETE FROM teams WHERE project_id = ? AND student_id = ?').run(projectId, studentId);
  return getProjectTeam(projectId);
}

// =============================================================================
// DOCUMENTS & STORAGE
// =============================================================================

async function saveStoredFile(
  filePath: string,
  buffer: Buffer,
  mimeType: string
): Promise<void> {
  if (isSupabaseConfigured) {
    const { error } = await getSupabaseAdmin()
      .storage.from(env.supabaseStorageBucket)
      .upload(filePath, buffer, {
        contentType: mimeType,
        upsert: false,
      });
    if (error) throw new Error(`Storage upload failed: ${error.message}`);
    return;
  }

  const safeFullPath = resolveSafeUploadPath(filePath);
  await fs.mkdir(path.dirname(safeFullPath), { recursive: true });
  await fs.writeFile(safeFullPath, buffer);
}

export async function readStoredFile(filePath: string): Promise<Buffer> {
  if (isSupabaseConfigured) {
    const { data, error } = await getSupabaseAdmin()
      .storage.from(env.supabaseStorageBucket)
      .download(filePath);
    if (error || !data) {
      throw Object.assign(new Error(error?.message || 'Document file could not be downloaded.'), { status: 404 });
    }
    const arrayBuf = await data.arrayBuffer();
    return Buffer.from(arrayBuf);
  }

  const safeFullPath = resolveSafeUploadPath(filePath);
  return fs.readFile(safeFullPath);
}

async function removeStoredFile(filePath: string): Promise<void> {
  if (isSupabaseConfigured) {
    await getSupabaseAdmin().storage.from(env.supabaseStorageBucket).remove([filePath]);
    return;
  }

  const safeFullPath = resolveSafeUploadPath(filePath);
  await fs.unlink(safeFullPath).catch(() => {});
}

export async function listProjectDocuments(projectId: string): Promise<DocumentRecord[]> {
  return listDocumentsForProjects([projectId]);
}

export async function listDocumentsForProjects(projectIds: string[]): Promise<DocumentRecord[]> {
  if (projectIds.length === 0) return [];

  if (isSupabaseConfigured) {
    const admin = getSupabaseAdmin();
    const { data: docs, error } = await admin
      .from('documents')
      .select('*')
      .in('project_id', projectIds)
      .order('uploaded_at', { ascending: false });
    if (error) throw new Error(error.message);
    if (!docs || docs.length === 0) return [];

    const uploaderIds = Array.from(new Set(docs.map((d) => String(d.uploaded_by))));
    const [usersRes, projsRes] = await Promise.all([
      admin.from('users').select('id, full_name').in('id', uploaderIds),
      admin.from('projects').select('id, title').in('id', projectIds),
    ]);

    const userMap = new Map((usersRes.data || []).map((u) => [String(u.id), String(u.full_name)]));
    const projMap = new Map((projsRes.data || []).map((p) => [String(p.id), String(p.title)]));

    return docs.map((d) => ({
      id: String(d.id),
      project_id: String(d.project_id),
      project_title: projMap.get(String(d.project_id)) || 'Project',
      uploaded_by: String(d.uploaded_by),
      uploader_name: userMap.get(String(d.uploaded_by)) || 'User',
      file_name: String(d.file_name),
      file_path: String(d.file_path),
      file_type: String(d.file_type),
      file_size: Number(d.file_size || 0),
      uploaded_at: String(d.uploaded_at),
    }));
  }

  const db = getSqliteDb();
  const placeholders = projectIds.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT d.*, u.full_name AS uploader_name, p.title AS project_title
       FROM documents d
       LEFT JOIN users u ON u.id = d.uploaded_by
       LEFT JOIN projects p ON p.id = d.project_id
       WHERE d.project_id IN (${placeholders})
       ORDER BY d.uploaded_at DESC`
    )
    .all(...projectIds) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    project_id: String(r.project_id),
    project_title: r.project_title ? String(r.project_title) : 'Project',
    uploaded_by: String(r.uploaded_by),
    uploader_name: r.uploader_name ? String(r.uploader_name) : 'User',
    file_name: String(r.file_name),
    file_path: String(r.file_path),
    file_type: String(r.file_type),
    file_size: Number(r.file_size || 0),
    uploaded_at: String(r.uploaded_at),
  }));
}

export async function getDocumentById(documentId: string): Promise<DocumentRecord | null> {
  if (isSupabaseConfigured) {
    const { data, error } = await getSupabaseAdmin()
      .from('documents')
      .select('*')
      .eq('id', documentId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    return {
      id: String(data.id),
      project_id: String(data.project_id),
      uploaded_by: String(data.uploaded_by),
      file_name: String(data.file_name),
      file_path: String(data.file_path),
      file_type: String(data.file_type),
      file_size: Number(data.file_size || 0),
      uploaded_at: String(data.uploaded_at),
    };
  }

  const db = getSqliteDb();
  const r = db.prepare('SELECT * FROM documents WHERE id = ?').get(documentId) as Record<string, unknown> | undefined;
  if (!r) return null;
  return {
    id: String(r.id),
    project_id: String(r.project_id),
    uploaded_by: String(r.uploaded_by),
    file_name: String(r.file_name),
    file_path: String(r.file_path),
    file_type: String(r.file_type),
    file_size: Number(r.file_size || 0),
    uploaded_at: String(r.uploaded_at),
  };
}

export async function createDocumentRecord(input: {
  projectId: string;
  uploadedBy: string;
  originalName: string;
  mimeType: string;
  fileTypeLabel: string;
  buffer: Buffer;
}): Promise<DocumentRecord> {
  const safeName = sanitizeFileName(input.originalName);
  const storagePath = `${input.projectId}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName}`;

  await saveStoredFile(storagePath, input.buffer, input.mimeType);

  try {
    if (isSupabaseConfigured) {
      const { data, error } = await getSupabaseAdmin()
        .from('documents')
        .insert({
          project_id: input.projectId,
          uploaded_by: input.uploadedBy,
          file_name: input.originalName,
          file_path: storagePath,
          file_type: input.fileTypeLabel,
          file_size: input.buffer.length,
        })
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to record document metadata.');

      await getSupabaseAdmin()
        .from('projects')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', input.projectId);

      const docs = await listProjectDocuments(input.projectId);
      const found = docs.find((d) => d.id === String(data.id));
      if (!found) throw new Error('Document saved but could not be reloaded.');
      return found;
    }

    const db = getSqliteDb();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO documents (id, project_id, uploaded_by, file_name, file_path, file_type, file_size, uploaded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, input.projectId, input.uploadedBy, input.originalName, storagePath, input.fileTypeLabel, input.buffer.length, now);

    db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, input.projectId);

    const docs = await listProjectDocuments(input.projectId);
    const found = docs.find((d) => d.id === id);
    if (!found) throw new Error('Document saved but could not be reloaded.');
    return found;
  } catch (err) {
    await removeStoredFile(storagePath).catch(() => {});
    throw err;
  }
}

export async function deleteDocumentRecord(doc: DocumentRecord): Promise<void> {
  await removeStoredFile(doc.file_path);

  if (isSupabaseConfigured) {
    const { error } = await getSupabaseAdmin().from('documents').delete().eq('id', doc.id);
    if (error) throw new Error(error.message);
    return;
  }

  const db = getSqliteDb();
  const result = db.prepare('DELETE FROM documents WHERE id = ?').run(doc.id);
  if (result.changes === 0) {
    throw Object.assign(new Error('Document not found.'), { status: 404 });
  }
}

// =============================================================================
// FEEDBACK
// =============================================================================

export async function listProjectFeedback(projectId: string): Promise<FeedbackRecord[]> {
  return listFeedbackForProjects([projectId]);
}

export async function listFeedbackForProjects(projectIds: string[]): Promise<FeedbackRecord[]> {
  if (projectIds.length === 0) return [];

  if (isSupabaseConfigured) {
    const admin = getSupabaseAdmin();
    const { data: rows, error } = await admin
      .from('feedback')
      .select('*')
      .in('project_id', projectIds)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    if (!rows || rows.length === 0) return [];

    const facultyIds = Array.from(new Set(rows.map((r) => String(r.faculty_id))));
    const [usersRes, projsRes] = await Promise.all([
      admin.from('users').select('id, full_name, email').in('id', facultyIds),
      admin.from('projects').select('id, title').in('id', projectIds),
    ]);

    const userMap = new Map((usersRes.data || []).map((u) => [String(u.id), u]));
    const projMap = new Map((projsRes.data || []).map((p) => [String(p.id), String(p.title)]));

    return rows.map((r) => {
      const f = userMap.get(String(r.faculty_id));
      return {
        id: String(r.id),
        project_id: String(r.project_id),
        project_title: projMap.get(String(r.project_id)) || 'Project',
        faculty_id: String(r.faculty_id),
        faculty_name: f ? String(f.full_name) : 'Faculty Guide',
        faculty_email: f ? String(f.email) : '',
        comments: String(r.comments),
        created_at: String(r.created_at),
      };
    });
  }

  const db = getSqliteDb();
  const placeholders = projectIds.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT f.*, u.full_name AS faculty_name, u.email AS faculty_email, p.title AS project_title
       FROM feedback f
       LEFT JOIN users u ON u.id = f.faculty_id
       LEFT JOIN projects p ON p.id = f.project_id
       WHERE f.project_id IN (${placeholders})
       ORDER BY f.created_at DESC`
    )
    .all(...projectIds) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    project_id: String(r.project_id),
    project_title: r.project_title ? String(r.project_title) : 'Project',
    faculty_id: String(r.faculty_id),
    faculty_name: r.faculty_name ? String(r.faculty_name) : 'Faculty Guide',
    faculty_email: r.faculty_email ? String(r.faculty_email) : '',
    comments: String(r.comments),
    created_at: String(r.created_at),
  }));
}

export async function createFeedbackRecord(input: {
  projectId: string;
  facultyId: string;
  comments: string;
}): Promise<FeedbackRecord> {
  if (isSupabaseConfigured) {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from('feedback')
      .insert({
        project_id: input.projectId,
        faculty_id: input.facultyId,
        comments: input.comments,
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'Failed to post feedback.');

    await admin
      .from('projects')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', input.projectId);

    const list = await listProjectFeedback(input.projectId);
    const created = list.find((item) => item.id === String(data.id));
    if (!created) throw new Error('Feedback saved but could not be loaded.');
    return created;
  }

  const db = getSqliteDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    'INSERT INTO feedback (id, project_id, faculty_id, comments, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, input.projectId, input.facultyId, input.comments, now);

  db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, input.projectId);

  const list = await listProjectFeedback(input.projectId);
  const created = list.find((item) => item.id === id);
  if (!created) throw new Error('Feedback saved but could not be loaded.');
  return created;
}

// =============================================================================
// DASHBOARD AGGREGATIONS & ACTIVITY FEED
// =============================================================================

export async function getDashboardSummary(user: PublicUser) {
  const projects = await listProjectsForUser(user);
  const projectIds = projects.map((p) => p.id);
  const [documents, feedback] = await Promise.all([
    listDocumentsForProjects(projectIds),
    listFeedbackForProjects(projectIds),
  ]);

  const activities: ActivityItem[] = [];

  for (const p of projects.slice(0, 8)) {
    activities.push({
      id: `proj-${p.id}`,
      type: 'project',
      title: p.title,
      detail: `Status: ${p.status} (${p.progress}% complete)`,
      project_id: p.id,
      timestamp: p.updated_at || p.created_at,
    });
  }

  for (const d of documents.slice(0, 8)) {
    activities.push({
      id: `doc-${d.id}`,
      type: 'document',
      title: d.file_name,
      detail: `Uploaded to ${d.project_title || 'project'} by ${d.uploader_name || 'student'}`,
      project_id: d.project_id,
      timestamp: d.uploaded_at,
    });
  }

  for (const f of feedback.slice(0, 8)) {
    activities.push({
      id: `fb-${f.id}`,
      type: 'feedback',
      title: `Review on ${f.project_title || 'project'}`,
      detail: `${f.faculty_name || 'Faculty'}: ${f.comments.slice(0, 80)}${f.comments.length > 80 ? '...' : ''}`,
      project_id: f.project_id,
      timestamp: f.created_at,
    });
  }

  if (user.role === 'admin') {
    const allUsers = await listUsers();
    for (const u of allUsers.slice(0, 6)) {
      activities.push({
        id: `usr-${u.id}`,
        type: 'user',
        title: `${u.full_name} registered`,
        detail: `Role: ${u.role} · ${u.email}`,
        timestamp: u.created_at,
      });
    }

    activities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return {
      stats: {
        totalStudents: allUsers.filter((u) => u.role === 'student').length,
        totalFaculty: allUsers.filter((u) => u.role === 'faculty').length,
        totalProjects: projects.length,
        activeProjects: projects.filter((p) => p.status !== 'Completed').length,
        completedProjects: projects.filter((p) => p.status === 'Completed').length,
        unassignedProjects: projects.filter((p) => !p.faculty_id).length,
      },
      projects,
      recentDocuments: documents.slice(0, 6),
      recentFeedback: feedback.slice(0, 6),
      recentActivities: activities.slice(0, 10),
    };
  }

  activities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  if (user.role === 'faculty') {
    return {
      stats: {
        totalAssigned: projects.length,
        underReview: projects.filter((p) => p.status === 'Under Review').length,
        pendingSubmissions: projects.filter((p) => p.status === 'Submitted' || p.status === 'In Progress').length,
        completedProjects: projects.filter((p) => p.status === 'Completed').length,
      },
      projects,
      recentDocuments: documents.slice(0, 8),
      recentFeedback: feedback.slice(0, 6),
      recentActivities: activities.slice(0, 10),
    };
  }

  const upcomingDeadlines = projects
    .filter((p) => p.deadline && p.status !== 'Completed')
    .sort((a, b) => String(a.deadline).localeCompare(String(b.deadline)))
    .slice(0, 5);

  return {
    stats: {
      totalProjects: projects.length,
      activeProjects: projects.filter((p) => p.status !== 'Completed').length,
      completedProjects: projects.filter((p) => p.status === 'Completed').length,
      totalDocuments: documents.length,
    },
    projects,
    upcomingDeadlines,
    recentDocuments: documents.slice(0, 6),
    recentFeedback: feedback.slice(0, 6),
    recentActivities: activities.slice(0, 10),
  };
}
