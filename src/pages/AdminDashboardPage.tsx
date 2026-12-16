import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { ProgressBar } from '../components/ProgressBar';
import { StatusText } from '../components/StatusText';
import { AppLayout } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { DashboardSummary, User } from '../types';
import { formatDateTime } from '../utils/format';

export function AdminDashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [facultyList, setFacultyList] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    try {
      const [sumData, facData] = await Promise.all([
        api.dashboard.getSummary(),
        api.faculty.listDirectory(),
      ]);
      setSummary(sumData);
      setFacultyList(facData.faculty);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin overview.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAssignFaculty(projectId: string, facultyId: string) {
    setError('');
    setNotice('');
    setAssigningId(projectId);
    try {
      await api.projects.assignFaculty(projectId, facultyId || null);
      setNotice('Faculty guide assignment updated.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign faculty guide.');
    } finally {
      setAssigningId(null);
    }
  }

  const stats = summary?.stats || {};
  const projects = summary?.projects || [];
  const activities = summary?.recentActivities || [];

  return (
    <AppLayout
      title="Admin Dashboard"
      primaryAction={
        <Link
          to="/admin/users"
          className="px-3.5 py-2 text-xs font-medium text-white bg-zinc-900 rounded-md hover:bg-zinc-800 transition-colors whitespace-nowrap"
        >
          Manage Users
        </Link>
      }
    >
      <div className="space-y-8">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            Platform Administration
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Oversee registered students and faculty, assign project guides, and monitor department progress.
          </p>
        </div>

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

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 bg-white border border-zinc-200 rounded-md divide-y lg:divide-y-0 lg:divide-x divide-zinc-200">
          <div className="p-5">
            <p className="text-xs text-zinc-500">Total Students</p>
            <p className="mt-2 text-2xl font-semibold text-zinc-900 font-mono-tabular">
              {loading ? '—' : stats.totalStudents ?? 0}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-zinc-500">Faculty Guides</p>
            <p className="mt-2 text-2xl font-semibold text-zinc-900 font-mono-tabular">
              {loading ? '—' : stats.totalFaculty ?? 0}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-zinc-500">Total Projects</p>
            <p className="mt-2 text-2xl font-semibold text-zinc-900 font-mono-tabular">
              {loading ? '—' : stats.totalProjects ?? 0}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-zinc-500">Active Projects</p>
            <p className="mt-2 text-2xl font-semibold text-zinc-900 font-mono-tabular">
              {loading ? '—' : stats.activeProjects ?? 0}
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
          <TableSkeleton rows={5} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Projects & Faculty Assignment */}
            <section className="lg:col-span-2 bg-white border border-zinc-200 rounded-md overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900">
                  Projects & Faculty Guide Assignment
                </h2>
                <Link to="/projects" className="text-xs font-medium text-zinc-600 hover:text-zinc-900">
                  View all
                </Link>
              </div>
              {projects.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    title="No projects registered"
                    description="When students create academic projects, you can assign faculty guides here."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-500">
                        <th className="py-2.5 px-5">Project</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4 w-32">Progress</th>
                        <th className="py-2.5 px-5">Faculty Guide</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 text-sm">
                      {projects.slice(0, 8).map((p) => (
                        <tr key={p.id} className="hover:bg-zinc-50">
                          <td className="py-3.5 px-5">
                            <Link
                              to={`/projects/${p.id}`}
                              className="font-medium text-zinc-900 hover:underline"
                            >
                              {p.title}
                            </Link>
                            <p className="text-xs text-zinc-500">
                              {p.domain} · Lead: {p.creator_name}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusText status={p.status} />
                          </td>
                          <td className="py-3.5 px-4">
                            <ProgressBar value={p.progress} />
                          </td>
                          <td className="py-3.5 px-5">
                            <select
                              aria-label={`Assign faculty guide for ${p.title}`}
                              value={p.faculty_id || ''}
                              disabled={assigningId === p.id}
                              onChange={(e) => handleAssignFaculty(p.id, e.target.value)}
                              className="w-full min-w-[160px] px-2.5 py-1.5 text-xs bg-white border border-zinc-300 rounded-md text-zinc-900 focus:outline-none focus:border-zinc-900"
                            >
                              <option value="">Unassigned</option>
                              {facultyList.map((f) => (
                                <option key={f.id} value={f.id}>
                                  {f.full_name}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Recent Platform Activity */}
            <section className="bg-white border border-zinc-200 rounded-md overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-200">
                <h2 className="text-sm font-semibold text-zinc-900">Recent Platform Activity</h2>
              </div>
              {activities.length === 0 ? (
                <p className="px-5 py-6 text-xs text-zinc-500">No platform activity yet.</p>
              ) : (
                <div className="divide-y divide-zinc-200">
                  {activities.map((item) => (
                    <div key={item.id} className="px-5 py-3.5">
                      <p className="text-xs font-medium text-zinc-900 truncate">{item.title}</p>
                      <p className="mt-0.5 text-xs text-zinc-500 line-clamp-2">{item.detail}</p>
                      <p className="mt-1 text-[11px] font-mono-tabular text-zinc-400">
                        {formatDateTime(item.timestamp)}
                      </p>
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
