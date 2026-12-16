import { Search, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { User, UserRole } from '../types';
import { formatDate } from '../utils/format';

export function UserManagementPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadUsers() {
    setLoading(true);
    setError('');
    try {
      const data = await api.admin.listUsers({ role: roleFilter, search });
      setUsers(data.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      loadUsers();
    }, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleFilter, search]);

  async function handleRoleChange(userId: string, newRole: UserRole) {
    setError('');
    setNotice('');
    setUpdatingId(userId);
    try {
      const res = await api.admin.updateUserRole(userId, newRole);
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.user : u)));
      setNotice(`Updated role for ${res.user.full_name} to ${res.user.role}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user role.');
    } finally {
      setUpdatingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await api.admin.deleteUser(deleteTarget.id);
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
      setNotice(`Removed user ${deleteTarget.full_name}.`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AppLayout title="User Management" breadcrumbs={['Administration']}>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            User Account Directory
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Review registered students, faculty guides, and administrators, and manage access roles.
          </p>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-zinc-200/70 rounded-md overflow-x-auto">
            {(['all', 'student', 'faculty', 'admin'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap ${
                  roleFilter === r ? 'bg-white text-zinc-900' : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {r === 'all' ? 'All Users' : r}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email..."
              aria-label="Search users"
              className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-zinc-300 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
            />
          </div>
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
          <TableSkeleton rows={5} />
        ) : users.length === 0 ? (
          <EmptyState
            title="No users found"
            description="No user accounts match the selected role filter or search query."
          />
        ) : (
          <div className="bg-white border border-zinc-200 rounded-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-500">
                    <th className="py-2.5 px-5">Full Name</th>
                    <th className="py-2.5 px-4">Email</th>
                    <th className="py-2.5 px-4">Role</th>
                    <th className="py-2.5 px-4">Registered</th>
                    <th className="py-2.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 text-sm">
                  {users.map((u) => {
                    const isSelf = u.id === currentUser?.id;
                    return (
                      <tr key={u.id} className="hover:bg-zinc-50 transition-colors">
                        <td className="py-3.5 px-5 font-medium text-zinc-900">
                          {u.full_name}
                          {isSelf ? ' (You)' : ''}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-zinc-600">{u.email}</td>
                        <td className="py-3.5 px-4">
                          <select
                            aria-label={`Role for ${u.full_name}`}
                            value={u.role}
                            disabled={updatingId === u.id || isSelf}
                            onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                            className="px-2.5 py-1.5 text-xs bg-white border border-zinc-300 rounded-md text-zinc-900 capitalize disabled:bg-zinc-50 disabled:text-zinc-500"
                          >
                            <option value="student">student</option>
                            <option value="faculty">faculty</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono-tabular text-zinc-500 whitespace-nowrap">
                          {formatDate(u.created_at)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(u)}
                              aria-label={`Delete ${u.full_name}`}
                              className="p-1.5 text-zinc-400 hover:text-red-600 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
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
        title="Delete user account"
        message={`Are you sure you want to remove "${deleteTarget?.full_name}" (${deleteTarget?.email})? Any projects or submissions created by this user may also be deleted.`}
        confirmLabel="Delete User"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </AppLayout>
  );
}
