export type UserRole = 'student' | 'faculty' | 'admin';

export type ProjectStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Submitted'
  | 'Under Review'
  | 'Completed';

export const PROJECT_STATUSES: ProjectStatus[] = [
  'Not Started',
  'In Progress',
  'Submitted',
  'Under Review',
  'Completed',
];

export interface User {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface Project {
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

export interface TeamMember {
  id: string;
  project_id: string;
  student_id: string;
  joined_at: string;
  full_name: string;
  email: string;
  role: UserRole;
}

export interface ProjectDocument {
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

export interface ProjectFeedback {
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

export interface BootstrapStatus {
  needsAdminSetup: boolean;
  requiresSecret: boolean;
  mode: 'supabase' | 'local';
}

export interface DashboardSummary {
  stats: Record<string, number>;
  projects: Project[];
  upcomingDeadlines?: Project[];
  recentDocuments: ProjectDocument[];
  recentFeedback: ProjectFeedback[];
  recentActivities: ActivityItem[];
}
