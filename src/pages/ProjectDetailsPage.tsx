import { Download, Edit3, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConfirmModal } from '../components/ConfirmModal';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { ProgressBar } from '../components/ProgressBar';
import { StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../layouts/AppLayout';
import { api } from '../services/api';
import {
  PROJECT_STATUSES,
  type Project,
  type ProjectDocument,
  type ProjectFeedback,
  type ProjectStatus,
  type TeamMember,
  type User,
} from '../types';
import { formatBytes, formatDate, formatDateTime } from '../utils/format';

const STUDENT_STATUSES: ProjectStatus[] = ['Not Started', 'In Progress', 'Submitted'];

export function ProjectDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [project, setProject] = useState<Project | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [feedback, setFeedback] = useState<ProjectFeedback[]>([]);
  const [facultyList, setFacultyList] = useState<User[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Progress & Status state
  const [progressInput, setProgressInput] = useState(0);
  const [statusInput, setStatusInput] = useState<ProjectStatus>('Not Started');
  const [savingProgress, setSavingProgress] = useState(false);

  // Edit details state
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDomain, setEditDomain] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [savingDetails, setSavingDetails] = useState(false);

  // Delete project state
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function loadProject() {
    if (!id) return;
    setError('');
    try {
      const data = await api.projects.get(id);
      setProject(data.project);
      setTeam(data.team);
      setDocuments(data.documents);
      setFeedback(data.feedback);
      setProgressInput(data.project.progress);
      setStatusInput(data.project.status);
      setEditTitle(data.project.title);
      setEditDomain(data.project.domain);
      setEditDeadline(data.project.deadline || '');
      setEditDescription(data.project.description);

      if (user?.role === 'admin') {
        const fac = await api.faculty.listDirectory();
        setFacultyList(fac.faculty);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load project.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProject();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.role]);

  async function handleSaveProgress(e: FormEvent) {
    e.preventDefault();
    if (!id) return;
    setSavingProgress(true);
    setError('');
    setNotice('');
    try {
      const res = await api.projects.update(id, {
        progress: progressInput,
        status: statusInput,
      });
      setProject(res.project);
      setNotice('Project progress and status updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update progress.');
    } finally {
      setSavingProgress(false);
    }
  }

  async function handleSaveDetails(e: FormEvent) {
    e.preventDefault();
    if (!id) return;
    setSavingDetails(true);
    setError('');
    setNotice('');
    try {
      const res = await api.projects.update(id, {
        title: editTitle.trim(),
        domain: editDomain.trim(),
        deadline: editDeadline || null,
        description: editDescription.trim(),
      });
      setProject(res.project);
      setEditing(false);
      setNotice('Project details saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update project details.');
    } finally {
      setSavingDetails(false);
    }
  }

  async function handleAssignFaculty(facultyId: string) {
    if (!id) return;
    setError('');
    setNotice('');
    try {
      const res = await api.projects.assignFaculty(id, facultyId || null);
      setProject(res.project);
      setNotice('Faculty guide updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to assign faculty guide.');
    }
  }

  async function handleDeleteProject() {
    if (!id) return;
    setDeleting(true);
    try {
      await api.projects.delete(id);
      navigate('/projects', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete project.');
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <AppLayout title="Project Details" breadcrumbs={['Projects']}>
        <TableSkeleton rows={5} />
      </AppLayout>
    );
  }

  if (!project) {
    return (
      <AppLayout title="Project Details" breadcrumbs={['Projects']}>
        <div className="bg-white border border-zinc-200 rounded-md p-6">
          <p className="text-sm text-red-700">{error || 'Project not found.'}</p>
          <Link to="/projects" className="mt-4 inline-block text-xs font-medium text-zinc-900 underline">
            Return to projects
          </Link>
        </div>
      </AppLayout>
    );
  }

  const canEditDetails = user?.role === 'admin' || user?.role === 'student';
  const canDeleteProject = user?.role === 'admin' || project.created_by === user?.id;
  const availableStatuses = user?.role === 'student' ? STUDENT_STATUSES : PROJECT_STATUSES;

  return (
    <AppLayout
      title={project.title}
      breadcrumbs={['Projects']}
      primaryAction={
        <div className="flex items-center gap-2">
          {canEditDetails && (
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 rounded-md hover:bg-zinc-50 transition-colors whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{editing ? 'Close Edit' : 'Edit Details'}</span>
            </button>
          )}
          {canDeleteProject && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {error && (
          <div className="px-4 py-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md">
            {error}
          </div>
        )}
        {notice && (
          <div className="px-4 py-3 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md">
            {notice}
          </div>
        )}

        {/* Overview Card */}
        <section className="bg-white border border-zinc-200 rounded-md p-6">
          {editing ? (
            <form onSubmit={handleSaveDetails} className="space-y-4">
              <h2 className="text-sm font-semibold text-zinc-900">Edit Project Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700">Title</label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-zinc-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700">Domain</label>
                  <input
                    type="text"
                    required
                    value={editDomain}
                    onChange={(e) => setEditDomain(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-zinc-300 rounded-md"
                  />
                </div>
              </div>
              <div className="max-w-xs">
                <label className="block text-xs font-medium text-zinc-700">Deadline</label>
                <input
                  type="date"
                  value={editDeadline}
                  onChange={(e) => setEditDeadline(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-zinc-300 rounded-md font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700">Description</label>
                <textarea
                  rows={4}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-zinc-300 rounded-md"
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={savingDetails}
                  className="px-4 py-2 text-xs font-medium text-white bg-zinc-900 rounded-md hover:bg-zinc-800 disabled:opacity-50"
                >
                  {savingDetails ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-4 py-2 text-xs font-medium text-zinc-700 border border-zinc-300 rounded-md hover:bg-zinc-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                    <span>{project.domain}</span>
                    <span aria-hidden="true">·</span>
                    <span>Created by {project.creator_name}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">Due {formatDate(project.deadline)}</span>
                  </div>
                  <h1 className="mt-1.5 text-xl font-semibold text-zinc-900">{project.title}</h1>
                </div>
                <StatusText status={project.status} />
              </div>

              <p className="text-sm text-zinc-700 leading-relaxed whitespace-pre-line">
                {project.description || 'No description provided for this project.'}
              </p>

              <div className="pt-4 border-t border-zinc-200 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-zinc-500 block">Faculty Guide</span>
                  <span className="mt-1 font-medium text-zinc-900 block">
                    {project.faculty_name || 'Unassigned'}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Team Size</span>
                  <span className="mt-1 font-medium text-zinc-900 font-mono-tabular block">
                    {team.length} {team.length === 1 ? 'member' : 'members'}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Last Updated</span>
                  <span className="mt-1 font-medium text-zinc-900 font-mono-tabular block">
                    {formatDateTime(project.updated_at)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Progress, Status & Admin Guide Assignment */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white border border-zinc-200 rounded-md p-6">
            <h2 className="text-sm font-semibold text-zinc-900">Progress & Status</h2>
            <div className="mt-3">
              <ProgressBar value={project.progress} />
            </div>

            <form onSubmit={handleSaveProgress} className="mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="progress-range" className="font-medium text-zinc-700">
                    Completion percentage
                  </label>
                  <span className="font-mono-tabular text-zinc-900">{progressInput}%</span>
                </div>
                <input
                  id="progress-range"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={progressInput}
                  onChange={(e) => setProgressInput(Number(e.target.value))}
                  className="mt-2 w-full accent-zinc-900"
                />
              </div>

              <div>
                <label htmlFor="status-select" className="block text-xs font-medium text-zinc-700">
                  Project status
                </label>
                <select
                  id="status-select"
                  value={statusInput}
                  onChange={(e) => setStatusInput(e.target.value as ProjectStatus)}
                  className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 focus:outline-none focus:border-zinc-900"
                >
                  {availableStatuses.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                  {!availableStatuses.includes(statusInput) && (
                    <option value={statusInput} disabled>
                      {statusInput}
                    </option>
                  )}
                </select>
                {user?.role === 'student' && (
                  <p className="mt-1 text-[11px] text-zinc-500">
                    Set status to Submitted when ready for faculty review.
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={savingProgress}
                className="px-4 py-2 text-xs font-medium text-white bg-zinc-900 rounded-md hover:bg-zinc-800 transition-colors disabled:opacity-50"
              >
                {savingProgress ? 'Updating...' : 'Update Progress & Status'}
              </button>
            </form>
          </section>

          {/* Team Summary & Faculty Assignment */}
          <section className="bg-white border border-zinc-200 rounded-md p-6 flex flex-col justify-between space-y-5">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900">Team Members</h2>
                {(user?.role === 'student' || user?.role === 'admin') && (
                  <Link
                    to={`/projects/${project.id}/team`}
                    className="text-xs font-medium text-zinc-700 hover:text-zinc-900 underline"
                  >
                    Manage team
                  </Link>
                )}
              </div>

              {team.length === 0 ? (
                <p className="mt-3 text-xs text-zinc-500">No student team members assigned yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-zinc-200 border-t border-zinc-200">
                  {team.map((member) => (
                    <li key={member.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-zinc-900 truncate">
                        {member.full_name}
                        {member.student_id === project.created_by ? ' (Lead)' : ''}
                      </span>
                      <span className="text-zinc-500 truncate">{member.email}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {user?.role === 'admin' && (
              <div className="pt-4 border-t border-zinc-200">
                <label htmlFor="assign-guide" className="block text-xs font-medium text-zinc-700">
                  Assign Faculty Guide (Admin)
                </label>
                <select
                  id="assign-guide"
                  value={project.faculty_id || ''}
                  onChange={(e) => handleAssignFaculty(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 focus:outline-none focus:border-zinc-900"
                >
                  <option value="">Unassigned</option>
                  {facultyList.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.full_name} ({f.email})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </section>
        </div>

        {/* Documents & Feedback Previews */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white border border-zinc-200 rounded-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900">
                Submitted Documents ({documents.length})
              </h2>
              <Link
                to={`/projects/${project.id}/documents`}
                className="text-xs font-medium text-zinc-700 hover:text-zinc-900 underline"
              >
                {user?.role === 'faculty' ? 'View all' : 'Upload / Manage'}
              </Link>
            </div>
            {documents.length === 0 ? (
              <p className="px-5 py-6 text-xs text-zinc-500">
                No PDF, DOCX, or PPTX deliverables uploaded yet.
              </p>
            ) : (
              <div className="divide-y divide-zinc-200">
                {documents.slice(0, 5).map((doc) => (
                  <div key={doc.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-zinc-900 truncate">{doc.file_name}</p>
                      <p className="text-[11px] text-zinc-500 font-mono-tabular">
                        {doc.file_type} · {formatBytes(doc.file_size)} · {doc.uploader_name}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => api.documents.download(doc.id, doc.file_name)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-700 border border-zinc-300 rounded-md hover:bg-zinc-50 shrink-0"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white border border-zinc-200 rounded-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900">
                Faculty Feedback ({feedback.length})
              </h2>
              <Link
                to={`/projects/${project.id}/feedback`}
                className="text-xs font-medium text-zinc-700 hover:text-zinc-900 underline"
              >
                {user?.role === 'faculty' || user?.role === 'admin' ? 'Add feedback' : 'View thread'}
              </Link>
            </div>
            {feedback.length === 0 ? (
              <p className="px-5 py-6 text-xs text-zinc-500">
                No faculty guide feedback has been posted yet.
              </p>
            ) : (
              <div className="divide-y divide-zinc-200">
                {feedback.slice(0, 5).map((fb) => (
                  <div key={fb.id} className="px-5 py-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-900">{fb.faculty_name}</span>
                      <span className="font-mono-tabular text-zinc-400">
                        {formatDateTime(fb.created_at)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-zinc-700 whitespace-pre-line">{fb.comments}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Delete project"
        message={`Are you sure you want to delete "${project.title}"? This action cannot be undone.`}
        confirmLabel="Delete Project"
        busy={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDeleteProject}
      />
    </AppLayout>
  );
}
