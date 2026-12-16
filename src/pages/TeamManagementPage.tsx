import { UserMinus, UserPlus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { AppLayout } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { Project, TeamMember, User } from '../types';
import { formatDateTime } from '../utils/format';

export function TeamManagementPage() {
  const { id: routeProjectId } = useParams<{ id: string }>();

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(routeProjectId || '');
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [emailInput, setEmailInput] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');

  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<TeamMember | null>(null);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [projRes, studRes] = await Promise.all([
          api.projects.list(),
          api.teams.studentsDirectory(),
        ]);
        if (!active) return;
        setProjects(projRes.projects);
        setStudents(studRes.students);
        if (routeProjectId) {
          setSelectedProjectId(routeProjectId);
        } else if (projRes.projects.length > 0) {
          setSelectedProjectId(projRes.projects[0].id);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load projects.');
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [routeProjectId]);

  useEffect(() => {
    if (!selectedProjectId) {
      setTeam([]);
      return;
    }
    api.teams
      .list(selectedProjectId)
      .then((res) => setTeam(res.team))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load team.'));
  }, [selectedProjectId]);

  const activeProject = projects.find((p) => p.id === selectedProjectId);

  async function handleAddBySelect(e: FormEvent) {
    e.preventDefault();
    if (!selectedProjectId || !selectedStudentId) return;
    setAdding(true);
    setError('');
    setNotice('');
    try {
      const res = await api.teams.addMember(selectedProjectId, { student_id: selectedStudentId });
      setTeam(res.team);
      setSelectedStudentId('');
      setNotice('Teammate added to project.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add teammate.');
    } finally {
      setAdding(false);
    }
  }

  async function handleAddByEmail(e: FormEvent) {
    e.preventDefault();
    if (!selectedProjectId || !emailInput.trim()) return;
    setAdding(true);
    setError('');
    setNotice('');
    try {
      const res = await api.teams.addMember(selectedProjectId, { email: emailInput.trim() });
      setTeam(res.team);
      setEmailInput('');
      setNotice('Teammate added to project.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add teammate.');
    } finally {
      setAdding(false);
    }
  }

  async function confirmRemove() {
    if (!removeTarget || !selectedProjectId) return;
    setRemoving(true);
    setError('');
    try {
      const res = await api.teams.removeMember(selectedProjectId, removeTarget.student_id);
      setTeam(res.team);
      setRemoveTarget(null);
      setNotice('Teammate removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove teammate.');
    } finally {
      setRemoving(false);
    }
  }

  const availableStudents = students.filter(
    (s) => !team.some((member) => member.student_id === s.id)
  );

  return (
    <AppLayout
      title="Team Management"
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
              Project Team Roster
            </h1>
            <p className="mt-1 text-sm text-zinc-600">
              Add registered student collaborators or manage existing team membership.
            </p>
          </div>

          {!routeProjectId && projects.length > 0 && (
            <select
              aria-label="Select project"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 min-w-[240px]"
            >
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

        {loading ? (
          <TableSkeleton rows={4} />
        ) : projects.length === 0 ? (
          <EmptyState
            title="No projects available"
            description="Create a project first before adding student teammates."
            action={
              <Link
                to="/projects/new"
                className="px-4 py-2 text-xs font-medium text-white bg-zinc-900 rounded-md hover:bg-zinc-800"
              >
                Create Project
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Roster Table */}
            <section className="lg:col-span-2 bg-white border border-zinc-200 rounded-md overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900">
                  Team Members ({team.length})
                </h2>
                {activeProject && (
                  <span className="text-xs text-zinc-500 truncate max-w-xs">
                    {activeProject.title}
                  </span>
                )}
              </div>

              {team.length === 0 ? (
                <p className="px-5 py-8 text-xs text-zinc-500">
                  No students assigned to this project team yet.
                </p>
              ) : (
                <div className="divide-y divide-zinc-200">
                  {team.map((member) => {
                    const isCreator = activeProject?.created_by === member.student_id;
                    return (
                      <div
                        key={member.id}
                        className="px-5 py-3.5 flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-zinc-900 truncate">
                            {member.full_name}
                            {isCreator ? ' · Project Lead' : ''}
                          </p>
                          <p className="text-xs text-zinc-500 truncate">
                            {member.email} · Joined{' '}
                            <span className="font-mono-tabular">
                              {formatDateTime(member.joined_at)}
                            </span>
                          </p>
                        </div>
                        {!isCreator && (
                          <button
                            type="button"
                            onClick={() => setRemoveTarget(member)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 transition-colors whitespace-nowrap shrink-0"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Add Member Controls */}
            <section className="bg-white border border-zinc-200 rounded-md p-5 space-y-6 h-fit">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">Add Student Teammate</h2>
                <p className="mt-1 text-xs text-zinc-500">
                  Select from registered students or invite by university email.
                </p>
              </div>

              <form onSubmit={handleAddBySelect} className="space-y-3">
                <label className="block text-xs font-medium text-zinc-700">
                  Select registered student
                </label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-md text-zinc-900"
                >
                  <option value="">Choose a student...</option>
                  {availableStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.email})
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={adding || !selectedStudentId}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-zinc-900 rounded-md hover:bg-zinc-800 disabled:opacity-50"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add Selected Student</span>
                </button>
              </form>

              <div className="pt-4 border-t border-zinc-200">
                <form onSubmit={handleAddByEmail} className="space-y-3">
                  <label className="block text-xs font-medium text-zinc-700">
                    Or add by student email
                  </label>
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="teammate@university.edu"
                    className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-md text-zinc-900"
                  />
                  <button
                    type="submit"
                    disabled={adding || !emailInput.trim()}
                    className="w-full px-3 py-2 text-xs font-medium text-zinc-800 bg-white border border-zinc-300 rounded-md hover:bg-zinc-50 disabled:opacity-50"
                  >
                    Add by Email
                  </button>
                </form>
              </div>
            </section>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(removeTarget)}
        title="Remove team member"
        message={`Remove ${removeTarget?.full_name} from this project team? They will no longer be able to edit the project or upload deliverables.`}
        confirmLabel="Remove Member"
        busy={removing}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={confirmRemove}
      />
    </AppLayout>
  );
}
