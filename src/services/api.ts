import type {
  BootstrapStatus,
  DashboardSummary,
  Project,
  ProjectDocument,
  ProjectFeedback,
  ProjectStatus,
  TeamMember,
  User,
  UserRole,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || '/api';

let inMemoryToken: string | null = null;

export function setApiToken(token: string | null): void {
  inMemoryToken = token;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'XMLHttpRequest');

  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) message = payload.error;
    } catch {
      // Ignore parse error
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export const api = {
  auth: {
    bootstrapStatus: () => request<BootstrapStatus>('/auth/bootstrap-status'),
    setupAdmin: (data: {
      full_name: string;
      email: string;
      password: string;
      setupSecret?: string;
    }) =>
      request<{ user: User; token: string }>('/auth/setup-admin', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    register: (data: {
      full_name: string;
      email: string;
      password: string;
      role: 'student' | 'faculty';
    }) =>
      request<{ user: User; token: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    login: (data: { email: string; password: string }) =>
      request<{ user: User; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    logout: () =>
      request<{ message: string }>('/auth/logout', {
        method: 'POST',
      }),
    me: () => request<{ user: User; token: string }>('/auth/me'),
  },

  dashboard: {
    getSummary: () => request<DashboardSummary>('/dashboard'),
  },

  projects: {
    list: (params?: { status?: string; search?: string }) => {
      const qs = new URLSearchParams();
      if (params?.status && params.status !== 'all') qs.set('status', params.status);
      if (params?.search) qs.set('search', params.search);
      const query = qs.toString();
      return request<{ projects: Project[] }>(`/projects${query ? `?${query}` : ''}`);
    },
    get: (id: string) =>
      request<{
        project: Project;
        team: TeamMember[];
        documents: ProjectDocument[];
        feedback: ProjectFeedback[];
      }>(`/projects/${id}`),
    create: (data: {
      title: string;
      description: string;
      domain: string;
      deadline?: string | null;
      memberIds?: string[];
    }) =>
      request<{ project: Project }>('/projects', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (
      id: string,
      data: Partial<{
        title: string;
        description: string;
        domain: string;
        status: ProjectStatus;
        progress: number;
        deadline: string | null;
        faculty_id: string | null;
      }>
    ) =>
      request<{ project: Project }>(`/projects/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      request<{ message: string }>(`/projects/${id}`, {
        method: 'DELETE',
      }),
    assignFaculty: (projectId: string, faculty_id: string | null) =>
      request<{ project: Project }>(`/projects/${projectId}/assign-faculty`, {
        method: 'PUT',
        body: JSON.stringify({ faculty_id }),
      }),
  },

  teams: {
    studentsDirectory: (search = '') =>
      request<{ students: User[] }>(
        `/students/directory${search ? `?search=${encodeURIComponent(search)}` : ''}`
      ),
    list: (projectId: string) => request<{ team: TeamMember[] }>(`/projects/${projectId}/team`),
    addMember: (projectId: string, payload: { student_id?: string; email?: string }) =>
      request<{ team: TeamMember[] }>(`/projects/${projectId}/team`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    removeMember: (projectId: string, studentId: string) =>
      request<{ team: TeamMember[] }>(`/projects/${projectId}/team/${studentId}`, {
        method: 'DELETE',
      }),
  },

  documents: {
    listAll: () => request<{ documents: ProjectDocument[] }>('/documents'),
    listByProject: (projectId: string) =>
      request<{ documents: ProjectDocument[] }>(`/projects/${projectId}/documents`),
    upload: (projectId: string, file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return request<{ document: ProjectDocument }>(`/projects/${projectId}/documents`, {
        method: 'POST',
        body: formData,
      });
    },
    download: async (docId: string, fileName: string) => {
      const headers = new Headers();
      headers.set('X-Requested-With', 'XMLHttpRequest');
      if (inMemoryToken) {
        headers.set('Authorization', `Bearer ${inMemoryToken}`);
      }
      const response = await fetch(`${API_BASE}/documents/${docId}/download`, {
        headers,
        credentials: 'include',
      });
      if (!response.ok) {
        let message = 'Failed to download document.';
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload.error) message = payload.error;
        } catch {
          // ignore
        }
        throw new Error(message);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },
    delete: (docId: string) =>
      request<{ message: string }>(`/documents/${docId}`, {
        method: 'DELETE',
      }),
  },

  feedback: {
    listAll: () => request<{ feedback: ProjectFeedback[] }>('/feedback'),
    listByProject: (projectId: string) =>
      request<{ feedback: ProjectFeedback[] }>(`/projects/${projectId}/feedback`),
    create: (projectId: string, payload: { comments: string; status?: ProjectStatus }) =>
      request<{ feedback: ProjectFeedback }>(`/projects/${projectId}/feedback`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },

  faculty: {
    listProjects: () => request<{ projects: Project[] }>('/faculty/projects'),
    listDirectory: () => request<{ faculty: User[] }>('/faculty/directory'),
  },

  admin: {
    listUsers: (params?: { role?: string; search?: string }) => {
      const qs = new URLSearchParams();
      if (params?.role && params.role !== 'all') qs.set('role', params.role);
      if (params?.search) qs.set('search', params.search);
      const query = qs.toString();
      return request<{ users: User[] }>(`/admin/users${query ? `?${query}` : ''}`);
    },
    listProjects: () => request<{ projects: Project[] }>('/admin/projects'),
    updateUserRole: (userId: string, role: UserRole) =>
      request<{ user: User }>(`/admin/users/${userId}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role }),
      }),
    deleteUser: (userId: string) =>
      request<{ message: string }>(`/admin/users/${userId}`, {
        method: 'DELETE',
      }),
  },
};
