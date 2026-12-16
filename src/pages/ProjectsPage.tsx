import { Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { ProgressBar } from '../components/ProgressBar';
import { StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../layouts/AppLayout';
import { api } from '../services/api';
import { PROJECT_STATUSES, type Project } from '../types';
import { formatDate } from '../utils/format';

export function ProjectsPage() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function loadProjects() {
    setLoading(true);
    setError('');
    try {
      const data = await api.projects.list({ status: statusFilter, search });
      setProjects(data.projects);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProjects();
    }, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, search]);

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.projects.delete(deleteTarget.id);
      setDeleteTarget(null);
      await loadProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete project.');
    } finally {
      setDeleting(false);
    }
  }

  const pageTitle =
    user?.role === 'admin'
      ? 'All Projects'
      : user?.role === 'faculty'
        ? 'Assigned Projects'
        : 'My Projects';

  return (
    <AppLayout
      title={pageTitle}
      primaryAction={
        user?.role !== 'faculty' ? (
          <Link
            to="/projects/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-zinc-900 rounded-md hover:bg-zinc-800 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Project</span>
          </Link>
        ) : undefined
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-zinc-200/70 rounded-md overflow-x-auto">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                statusFilter === 'all'
                  ? 'bg-white text-zinc-900'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              All
            </button>
            {PROJECT_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white text-zinc-900'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or domain..."
              aria-label="Search projects"
              className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-zinc-300 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
            />
          </div>
        </div>

        {error && (
          <div className="px-4 py-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md">
            {error}
          </div>
        )}

        {loading ? (
          <TableSkeleton rows={5} />
        ) : projects.length === 0 ? (
          <EmptyState
            title="No matching projects"
            description={
              search || statusFilter !== 'all'
                ? 'Try clearing your search query or selecting a different status filter.'
                : user?.role === 'faculty'
                  ? 'No projects are currently assigned to you.'
                  : 'Create your first academic project to get started.'
            }
            action={
              user?.role !== 'faculty' ? (
                <Link
                  to="/projects/new"
                  className="px-4 py-2 text-xs font-medium text-white bg-zinc-900 rounded-md hover:bg-zinc-800 transition-colors"
                >
                  Create Project
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="bg-white border border-zinc-200 rounded-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-500">
                    <th className="py-2.5 px-5">Project</th>
                    <th className="py-2.5 px-4">Domain</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 w-40">Progress</th>
                    <th className="py-2.5 px-4">Faculty Guide</th>
                    <th className="py-2.5 px-4">Deadline</th>
                    <th className="py-2.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 text-sm">
                  {projects.map((p) => {
                    const canDelete = user?.role === 'admin' || p.created_by === user?.id;
                    return (
                      <tr key={p.id} className="hover:bg-zinc-50 transition-colors">
                        <td className="py-3.5 px-5">
                          <Link
                            to={`/projects/${p.id}`}
                            className="font-medium text-zinc-900 hover:underline"
                          >
                            {p.title}
                          </Link>
                          <p className="text-xs text-zinc-500">
                            <span className="tabular-nums">{p.team_count || 0}</span> members ·{' '}
                            <span className="tabular-nums">{p.document_count || 0}</span> docs ·{' '}
                            <span className="tabular-nums">{p.feedback_count || 0}</span> reviews
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-zinc-600">{p.domain}</td>
                        <td className="py-3.5 px-4">
                          <StatusText status={p.status} />
                        </td>
                        <td className="py-3.5 px-4">
                          <ProgressBar value={p.progress} />
                        </td>
                        <td className="py-3.5 px-4 text-xs text-zinc-600">
                          {p.faculty_name || 'Unassigned'}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono-tabular text-zinc-600 whitespace-nowrap">
                          {formatDate(p.deadline)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <Link
                              to={`/projects/${p.id}`}
                              className="text-xs font-medium text-zinc-900 hover:underline"
                            >
                              Open
                            </Link>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(p)}
                                aria-label={`Delete ${p.title}`}
                                className="p-1 text-zinc-400 hover:text-red-600 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete project"
        message={`Are you sure you want to permanently delete "${deleteTarget?.title}"? All associated team records, submitted documents, and feedback will be removed.`}
        confirmLabel="Delete Project"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </AppLayout>
  );
}
