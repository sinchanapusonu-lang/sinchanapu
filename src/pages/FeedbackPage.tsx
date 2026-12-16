import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../layouts/AppLayout';
import { api } from '../services/api';
import {
  PROJECT_STATUSES,
  type Project,
  type ProjectFeedback,
  type ProjectStatus,
} from '../types';
import { formatDateTime } from '../utils/format';

export function FeedbackPage() {
  const { id: routeProjectId } = useParams<{ id: string }>();
  const { user } = useAuth();

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(routeProjectId || 'all');
  const [reviewProjectId, setReviewProjectId] = useState(routeProjectId || '');
  const [feedbackList, setFeedbackList] = useState<ProjectFeedback[]>([]);

  const [comments, setComments] = useState('');
  const [nextStatus, setNextStatus] = useState<ProjectStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const projRes = await api.projects.list();
      setProjects(projRes.projects);
      if (routeProjectId) {
        setSelectedProjectId(routeProjectId);
        setReviewProjectId(routeProjectId);
      } else if (projRes.projects.length > 0 && !reviewProjectId) {
        setReviewProjectId(projRes.projects[0].id);
      }

      const fbRes = routeProjectId
        ? await api.feedback.listByProject(routeProjectId)
        : await api.feedback.listAll();
      setFeedbackList(fbRes.feedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load feedback.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeProjectId]);

  async function refreshFeedback(projectId: string) {
    try {
      const res =
        projectId && projectId !== 'all'
          ? await api.feedback.listByProject(projectId)
          : await api.feedback.listAll();
      setFeedbackList(res.feedback);
      const projRes = await api.projects.list();
      setProjects(projRes.projects);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh feedback.');
    }
  }

  async function handleFilterChange(projectId: string) {
    setSelectedProjectId(projectId);
    if (projectId !== 'all') setReviewProjectId(projectId);
    await refreshFeedback(projectId);
  }

  async function handlePostFeedback(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!reviewProjectId) {
      setError('Select a project to review.');
      return;
    }
    if (comments.trim().length < 2) {
      setError('Please enter feedback comments.');
      return;
    }

    setSubmitting(true);
    try {
      await api.feedback.create(reviewProjectId, {
        comments: comments.trim(),
        status: nextStatus || undefined,
      });
      setComments('');
      setNextStatus('');
      setNotice('Faculty feedback posted.');
      await refreshFeedback(selectedProjectId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  }

  const canPostFeedback = user?.role === 'faculty' || user?.role === 'admin';
  const activeProject = routeProjectId ? projects.find((p) => p.id === routeProjectId) : undefined;
  const reviewTargetProject = projects.find((p) => p.id === reviewProjectId);

  return (
    <AppLayout
      title="Faculty Feedback"
      breadcrumbs={activeProject ? ['Projects', activeProject.title] : undefined}
      primaryAction={
        activeProject ? (
          <Link
            to={`/projects/${activeProject.id}`}
            className="px-3.5 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 rounded-md hover:bg-zinc-50 whitespace-nowrap"
          >
            Back to Project
          </Link>
        ) : undefined
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
              Faculty Review & Feedback
            </h1>
            <p className="mt-1 text-sm text-zinc-600">
              {canPostFeedback
                ? 'Provide actionable suggestions and update review statuses for assigned projects.'
                : 'Review guidance, evaluation notes, and revision suggestions from your faculty guide.'}
            </p>
          </div>

          {!routeProjectId && projects.length > 0 && (
            <select
              aria-label="Filter feedback by project"
              value={selectedProjectId}
              onChange={(e) => handleFilterChange(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 min-w-[220px]"
            >
              <option value="all">All accessible projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          )}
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

        {canPostFeedback && projects.length > 0 && (
          <form
            onSubmit={handlePostFeedback}
            className="bg-white border border-zinc-200 rounded-md p-6 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-zinc-900">Submit Review Feedback</h2>
              {reviewTargetProject && <StatusText status={reviewTargetProject.status} />}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {!routeProjectId && (
                <div>
                  <label className="block text-xs font-medium text-zinc-700">Project</label>
                  <select
                    value={reviewProjectId}
                    onChange={(e) => setReviewProjectId(e.target.value)}
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-700">
                  Update project status (optional)
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as ProjectStatus | '')}
                  className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
                >
                  <option value="">Keep current status</option>
                  {PROJECT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="fb-comments" className="block text-xs font-medium text-zinc-700">
                Evaluation comments & recommendations
              </label>
              <textarea
                id="fb-comments"
                rows={4}
                required
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Write constructive feedback on architecture, deliverables, methodology, or required revisions..."
                className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-zinc-900 rounded-md hover:bg-zinc-800 transition-colors disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Post Feedback'}
            </button>
          </form>
        )}

        {loading ? (
          <TableSkeleton rows={4} />
        ) : feedbackList.length === 0 ? (
          <EmptyState
            title="No feedback recorded"
            description={
              canPostFeedback
                ? 'Submit your first evaluation note using the review form above.'
                : 'Faculty guide feedback will appear here once your project is reviewed.'
            }
          />
        ) : (
          <div className="bg-white border border-zinc-200 rounded-md divide-y divide-zinc-200">
            {feedbackList.map((item) => (
              <article key={item.id} className="p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-zinc-900">{item.faculty_name}</span>
                    {!routeProjectId && (
                      <>
                        <span aria-hidden="true" className="text-zinc-400">
                          ·
                        </span>
                        <Link
                          to={`/projects/${item.project_id}`}
                          className="text-zinc-600 hover:text-zinc-900 hover:underline"
                        >
                          {item.project_title}
                        </Link>
                      </>
                    )}
                  </div>
                  <span className="font-mono-tabular text-zinc-400">
                    {formatDateTime(item.created_at)}
                  </span>
                </div>
                <p className="text-sm text-zinc-700 leading-relaxed whitespace-pre-line">
                  {item.comments}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
