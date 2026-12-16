import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { ProgressBar } from '../components/ProgressBar';
import { StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { DashboardSummary } from '../types';
import { formatBytes, formatDate, formatDateTime } from '../utils/format';

export function FacultyDashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.dashboard
      .getSummary()
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = summary?.stats || {};
  const projects = summary?.projects || [];
  const recentDocs = summary?.recentDocuments || [];

  async function handleDownload(docId: string, fileName: string) {
    try {
      await api.documents.download(docId, fileName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    }
  }

  return (
    <AppLayout
      title="Faculty Dashboard"
      primaryAction={
        <Link
          to="/feedback"
          className="px-3.5 py-2 text-xs font-medium text-white bg-zinc-900 rounded-md hover:bg-zinc-800 transition-colors whitespace-nowrap"
        >
          Review Projects
        </Link>
      }
    >
      <div className="space-y-8">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            Welcome, {user?.full_name}
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Monitor assigned student teams, review submitted deliverables, and record evaluation feedback.
          </p>
        </div>

        {error && (
          <div className="px-4 py-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-zinc-200 rounded-md divide-y lg:divide-y-0 lg:divide-x divide-zinc-200">
          <div className="p-5">
            <p className="text-xs text-zinc-500">Assigned Projects</p>
            <p className="mt-2 text-2xl font-semibold text-zinc-900 font-mono-tabular">
              {loading ? '—' : stats.totalAssigned ?? 0}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-zinc-500">Under Review</p>
            <p className="mt-2 text-2xl font-semibold text-zinc-900 font-mono-tabular">
              {loading ? '—' : stats.underReview ?? 0}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-zinc-500">Pending Submissions</p>
            <p className="mt-2 text-2xl font-semibold text-zinc-900 font-mono-tabular">
              {loading ? '—' : stats.pendingSubmissions ?? 0}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-zinc-500">Completed</p>
            <p className="mt-2 text-2xl font-semibold text-zinc-900 font-mono-tabular">
              {loading ? '—' : stats.completedProjects ?? 0}
            </p>
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={4} />
        ) : projects.length === 0 ? (
          <EmptyState
            title="No assigned projects"
            description="Projects assigned to you by a platform administrator will appear here for review and supervision."
          />
        ) : (
          <div className="space-y-6">
            {/* Student Project Progress */}
            <section className="bg-white border border-zinc-200 rounded-md overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900">Student Project Progress</h2>
                <Link to="/projects" className="text-xs font-medium text-zinc-600 hover:text-zinc-900">
                  All assigned
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-500">
                      <th className="py-2.5 px-5">Project</th>
                      <th className="py-2.5 px-4">Domain</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 w-44">Progress</th>
                      <th className="py-2.5 px-4">Deadline</th>
                      <th className="py-2.5 px-5 text-right">Review</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 text-sm">
                    {projects.map((p) => (
                      <tr key={p.id} className="hover:bg-zinc-50 transition-colors">
                        <td className="py-3.5 px-5">
                          <Link
                            to={`/projects/${p.id}`}
                            className="font-medium text-zinc-900 hover:underline"
                          >
                            {p.title}
                          </Link>
                          <p className="text-xs text-zinc-500">
                            Lead: {p.creator_name} ·{' '}
                            <span className="tabular-nums">{p.team_count || 1}</span> members
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-zinc-600">{p.domain}</td>
                        <td className="py-3.5 px-4">
                          <StatusText status={p.status} />
                        </td>
                        <td className="py-3.5 px-4">
                          <ProgressBar value={p.progress} />
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono-tabular text-zinc-600 whitespace-nowrap">
                          {formatDate(p.deadline)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <Link
                            to={`/projects/${p.id}/feedback`}
                            className="text-xs font-medium text-zinc-900 hover:underline"
                          >
                            Evaluate
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Recently Submitted Documents */}
            <section className="bg-white border border-zinc-200 rounded-md overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900">Recently Submitted Documents</h2>
                <Link to="/documents" className="text-xs font-medium text-zinc-600 hover:text-zinc-900">
                  View all
                </Link>
              </div>
              {recentDocs.length === 0 ? (
                <p className="px-5 py-6 text-xs text-zinc-500">
                  No documents have been submitted on your assigned projects yet.
                </p>
              ) : (
                <div className="divide-y divide-zinc-200">
                  {recentDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-zinc-50"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-900 truncate">{doc.file_name}</p>
                        <p className="mt-0.5 text-xs text-zinc-500 truncate">
                          {doc.project_title} · {doc.file_type} ·{' '}
                          <span className="font-mono-tabular">{formatBytes(doc.file_size)}</span> · Uploaded by{' '}
                          {doc.uploader_name} ·{' '}
                          <span className="font-mono-tabular">{formatDateTime(doc.uploaded_at)}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDownload(doc.id, doc.file_name)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 rounded-md hover:bg-zinc-100 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
