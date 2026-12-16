import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getDashboardPathForRole, useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login, setupAdmin, bootstrapStatus } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'admin-setup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [setupSecret, setSetupSecret] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      navigate(getDashboardPathForRole(user.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdminSetupSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!email.trim()) {
      setError('Please enter an administrator email.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await setupAdmin({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        setupSecret: setupSecret || undefined,
      });
      navigate(getDashboardPathForRole(user.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to configure administrator.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#fafafa] flex flex-col justify-center px-4 py-12">
      <div className="w-full max-w-md mx-auto">
        <div className="mb-8">
          <p className="text-xs font-medium text-zinc-500">Academic Workspace</p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900">
            Student Project Management Platform
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            Coordinate academic projects, team deliverables, and faculty guide reviews.
          </p>
        </div>

        {bootstrapStatus?.needsAdminSetup && (
          <div className="mb-4 flex items-center gap-1 p-1 bg-zinc-200/70 rounded-md">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-1.5 px-3 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                mode === 'login' ? 'bg-white text-zinc-900' : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('admin-setup');
                setError('');
              }}
              className={`flex-1 py-1.5 px-3 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                mode === 'admin-setup'
                  ? 'bg-white text-zinc-900'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Initial Admin Setup
            </button>
          </div>
        )}

        <div className="bg-white border border-zinc-200 rounded-md p-6 sm:p-8">
          {mode === 'login' ? (
            <>
              <h2 className="text-base font-semibold text-zinc-900">Sign in to your account</h2>
              <p className="mt-1 text-xs text-zinc-500">
                Enter your university credentials to access your role dashboard.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mt-4 px-3.5 py-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-medium text-zinc-700">
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@university.edu"
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
                  />
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-medium text-zinc-700">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 text-sm font-medium text-white bg-zinc-900 rounded-md hover:bg-zinc-800 transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Signing in...' : 'Sign In'}
                </button>
              </form>
            </>
          ) : (
            <>
              <h2 className="text-base font-semibold text-zinc-900">
                Create primary administrator
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                No administrator exists yet. Claim the initial admin account to manage users and assign faculty guides.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mt-4 px-3.5 py-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleAdminSetupSubmit} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="admin-name" className="block text-xs font-medium text-zinc-700">
                    Full name
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Dr. Elena Vance"
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
                  />
                </div>

                <div>
                  <label htmlFor="admin-email" className="block text-xs font-medium text-zinc-700">
                    Administrator email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@university.edu"
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
                  />
                </div>

                <div>
                  <label htmlFor="admin-password" className="block text-xs font-medium text-zinc-700">
                    Password (minimum 8 characters)
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
                  />
                </div>

                {bootstrapStatus?.requiresSecret && (
                  <div>
                    <label htmlFor="admin-secret" className="block text-xs font-medium text-zinc-700">
                      Administrator setup secret
                    </label>
                    <input
                      id="admin-secret"
                      type="password"
                      required
                      value={setupSecret}
                      onChange={(e) => setSetupSecret(e.target.value)}
                      placeholder="Configured ADMIN_SETUP_SECRET"
                      className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 text-sm font-medium text-white bg-zinc-900 rounded-md hover:bg-zinc-800 transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Creating admin...' : 'Create Administrator Account'}
                </button>
              </form>
            </>
          )}

          <div className="mt-6 pt-5 border-t border-zinc-200 flex items-center justify-between text-xs text-zinc-600">
            <span>Need a student or faculty account?</span>
            <Link to="/register" className="font-medium text-zinc-900 hover:underline">
              Register account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
