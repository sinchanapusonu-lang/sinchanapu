import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { User } from '../types';

export function CreateProjectPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [domain, setDomain] = useState('');
  const [deadline, setDeadline] = useState('');
  const [description, setDescription] = useState('');
  const [students, setStudents] = useState<User[]>([]);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [studentQuery, setStudentQuery] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.teams
      .studentsDirectory()
      .then((res) => {
        setStudents(res.students.filter((s) => s.id !== user?.id));
      })
      .catch(() => {
        // Non-blocking
      });
  }, [user?.id]);

  function toggleMember(studentId: string) {
    setSelectedMemberIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (title.trim().length < 3) {
      setError('Project title must be at least 3 characters.');
      return;
    }
    if (domain.trim().length < 2) {
      setError('Academic domain or department is required.');
      return;
    }

    setSubmitting(true);
    try {
      const { project } = await api.projects.create({
        title: title.trim(),
        domain: domain.trim(),
        description: description.trim(),
        deadline: deadline || null,
        memberIds: selectedMemberIds,
      });
      navigate(`/projects/${project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create project.');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredStudents = students.filter(
    (s) =>
      s.full_name.toLowerCase().includes(studentQuery.toLowerCase()) ||
      s.email.toLowerCase().includes(studentQuery.toLowerCase())
  );

  return (
    <AppLayout title="Create Project" breadcrumbs={['Projects']}>
      <div className="max-w-2xl">
        <div className="mb-6">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            Create New Academic Project
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Define project scope, domain, target deadline, and initial student team members.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-zinc-200 rounded-md p-6 space-y-5"
        >
          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="proj-title" className="block text-xs font-medium text-zinc-700">
              Project title
            </label>
            <input
              id="proj-title"
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Autonomous Campus Energy Telemetry System"
              className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="proj-domain" className="block text-xs font-medium text-zinc-700">
                Academic domain / department
              </label>
              <input
                id="proj-domain"
                type="text"
                required
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="Computer Science / Embedded IoT"
                className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label htmlFor="proj-deadline" className="block text-xs font-medium text-zinc-700">
                Target deadline (optional)
              </label>
              <input
                id="proj-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 font-mono-tabular focus:outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          <div>
            <label htmlFor="proj-desc" className="block text-xs font-medium text-zinc-700">
              Project abstract & objectives
            </label>
            <textarea
              id="proj-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize problem statement, methodology, and expected deliverables..."
              className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
            />
          </div>

          {students.length > 0 && (
            <div className="pt-2 border-t border-zinc-200">
              <div className="flex items-center justify-between gap-2 mb-2">
                <label className="text-xs font-medium text-zinc-700">
                  Add initial teammates (optional)
                </label>
                <span className="text-xs font-mono-tabular text-zinc-500">
                  {selectedMemberIds.length} selected
                </span>
              </div>
              <input
                type="search"
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
                placeholder="Filter registered students by name or email..."
                className="mb-2 w-full px-3 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
              />
              <div className="max-h-40 overflow-y-auto border border-zinc-200 rounded-md divide-y divide-zinc-200">
                {filteredStudents.length === 0 ? (
                  <p className="px-3 py-2.5 text-xs text-zinc-500">No matching students found.</p>
                ) : (
                  filteredStudents.map((student) => (
                    <label
                      key={student.id}
                      className="flex items-center justify-between px-3 py-2 text-xs hover:bg-zinc-50 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={selectedMemberIds.includes(student.id)}
                          onChange={() => toggleMember(student.id)}
                          className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
                        />
                        <span className="font-medium text-zinc-900 truncate">
                          {student.full_name}
                        </span>
                      </span>
                      <span className="text-zinc-500 truncate ml-3">{student.email}</span>
                    </label>
                  ))
                )}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-zinc-200 flex items-center justify-end gap-3">
            <Link
              to="/projects"
              className="px-4 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 rounded-md hover:bg-zinc-50 transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-zinc-900 rounded-md hover:bg-zinc-800 transition-colors disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
