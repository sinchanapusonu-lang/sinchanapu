import { Plus } from 'lucide-react';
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
import { formatDate, formatDateTime, isDeadlineOverdue, isDeadlineSoon } from '../utils/format';

export function StudentDashboardPage() {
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
  const deadlines = summary?.upcomingDeadlines || [];
  const activities = summary?.recentActivities || [];

  return (
    <AppLayout
      title="Student Dashboard"
      primaryAction={
        <Link
          to="/projects/new"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-zinc-900 rounded-md hover:bg-zinc-800 transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Project</span>
        </Link>
      }
    >
      <div className="space-y-8">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            Welcome back, {user?.full_name}
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Track your active academic projects, milestones, team deliverables, and guide reviews.
          </p>
        </div>

        {error && (
          <div className="px-4 py-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md">
            {error}
          </div>
        )}

        {/* Metrics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-zinc-200 rounded-md divide-y lg:divide-y-0 lg:divide-x divide-zinc-200">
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
            <p className="text-xs text-zinc-500">Completed Projects</p>
            <p className="mt-2 text-2xl font-semibold text-zinc-900 font-mono-tabular">
              {loading ? '—' : stats.completedProjects ?? 0}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-zinc-500">Submitted Documents</p>
            <p className="mt-2 text-2xl font-semibold text-zinc-900 font-mono-tabular">
              {loading ? '—' : stats.totalDocuments ?? 0}
            </p>
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={4} />
        ) : projects.length === 0 ? (
          <EmptyState
            title="No projects yet"
            description="Create your first academic project to invite teammates, upload deliverables, and track milestones."
            action={
              <Link
                to="/projects/new"
                className="px-4 py-2 text-xs font-medium text-white bg-zinc-900 rounded-md hover:bg-zinc-800 transition-colors"
              >
                Create First Project
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Project Progress Indicators */}
            <section className="lg:col-span-2 bg-white border border-zinc-200 rounded-md overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900">Project Progress</h2>
                <Link to="/projects" className="text-xs font-medium text-zinc-600 hover:text-zinc-900">
                  View all
                </Link>
              </div>
              <div className="divide-y divide-zinc-200">
                {projects.slice(0, 6).map((project) => (
                  <Link
                    key={project.id}
                    to={`/projects/${project.id}`}
                    className="block px-5 py-4 hover:bg-zinc-50 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-900 truncate">{project.title}</p>
                        <p className="mt-0.5 text-xs text-zinc-500 truncate">
                          {project.domain} · Guide: {project.faculty_name || 'Unassigned'} ·{' '}
                          <span className="tabular-nums">{project.team_count || 1}</span> members
                        </p>
                      </div>
                      <StatusText status={project.status} />
                    </div>
                    <div className="mt-3">
                      <ProgressBar value={project.progress} />
                    </div>
                  </Link>
                ))}
              </div>
            </section>

            {/* Right Column: Deadlines & Activity */}
            <div className="space-y-6">
              <section className="bg-white border border-zinc-200 rounded-md overflow-hidden">
                <div className="px-5 py-3.5 border-b border-zinc-200">
                  <h2 className="text-sm font-semibold text-zinc-900">Upcoming Deadlines</h2>
                </div>
                {deadlines.length === 0 ? (
                  <p className="px-5 py-6 text-xs text-zinc-500">
                    No upcoming project deadlines scheduled.
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-200">
                    {deadlines.map((p) => {
                      const overdue = isDeadlineOverdue(p.deadline, p.status);
                      const soon = isDeadlineSoon(p.deadline);
                      return (
                        <Link
                          key={p.id}
                          to={`/projects/${p.id}`}
                          className="block px-5 py-3.5 hover:bg-zinc-50 transition-colors"
                        >
                          <p className="text-sm font-medium text-zinc-900 truncate">{p.title}</p>
                          <div className="mt-1 flex items-center justify-between text-xs">
                            <span
                              className={`font-mono-tabular ${
                                overdue
                                  ? 'text-red-600 font-medium'
                                  : soon
                                    ? 'text-amber-700 font-medium'
                                    : 'text-zinc-500'
                              }`}
                            >
                              {formatDate(p.deadline)}
                              {overdue ? ' (Overdue)' : soon ? ' (Due soon)' : ''}
                            </span>
                            <span className="text-zinc-500 font-mono-tabular">{p.progress}%</span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="bg-white border border-zinc-200 rounded-md overflow-hidden">
                <div className="px-5 py-3.5 border-b border-zinc-200">
                  <h2 className="text-sm font-semibold text-zinc-900">Recent Activity</h2>
                </div>
                {activities.length === 0 ? (
                  <p className="px-5 py-6 text-xs text-zinc-500">No recent activity recorded.</p>
                ) : (
                  <div className="divide-y divide-zinc-200">
                    {activities.slice(0, 6).map((item) => (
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
          </div>
        )}
      </div>
    </AppLayout>
  );
}
