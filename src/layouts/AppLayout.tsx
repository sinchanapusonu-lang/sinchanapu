import {
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { getDashboardPathForRole, useAuth } from '../context/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

export function AppLayout({
  title,
  breadcrumbs,
  primaryAction,
  children,
}: {
  title: string;
  breadcrumbs?: string[];
  primaryAction?: ReactNode;
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const dashboardPath = getDashboardPathForRole(user.role);

  const navItems: NavItem[] = [
    { to: dashboardPath, label: 'Dashboard', icon: LayoutDashboard },
    {
      to: '/projects',
      label:
        user.role === 'admin'
          ? 'All Projects'
          : user.role === 'faculty'
            ? 'Assigned Projects'
            : 'My Projects',
      icon: FolderKanban,
    },
  ];

  if (user.role === 'student' || user.role === 'admin') {
    navItems.push({ to: '/projects/new', label: 'Create Project', icon: Plus });
    navItems.push({ to: '/teams', label: 'Teams', icon: Users });
  }

  navItems.push({ to: '/documents', label: 'Documents', icon: FileText });
  navItems.push({ to: '/feedback', label: 'Feedback', icon: MessageSquare });

  if (user.role === 'admin') {
    navItems.push({ to: '/admin/users', label: 'User Management', icon: ShieldCheck });
  }

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const roleLabel =
    user.role === 'admin' ? 'Administrator' : user.role === 'faculty' ? 'Faculty Guide' : 'Student';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-zinc-50 border-r border-zinc-200">
      <div className="h-14 px-5 flex items-center justify-between border-b border-zinc-200 shrink-0">
        <Link
          to={dashboardPath}
          onClick={() => setMobileOpen(false)}
          className="text-sm font-semibold tracking-tight text-zinc-900 whitespace-nowrap"
        >
          Academic Projects
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-zinc-500 hover:text-zinc-900"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/projects'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 text-sm rounded-md transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-zinc-900 text-white font-medium'
                    : 'text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-zinc-200 space-y-3 shrink-0">
        <div className="min-w-0">
          <p className="text-sm font-medium text-zinc-900 truncate">{user.full_name}</p>
          <p className="text-xs text-zinc-500 truncate">
            {roleLabel} · {user.email}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 rounded-md hover:bg-zinc-100 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#fafafa] text-zinc-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-zinc-950/30"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[80vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 bg-white border-b border-zinc-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-zinc-600 hover:text-zinc-900"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              {breadcrumbs && breadcrumbs.length > 0 ? (
                <div className="flex items-center gap-2 min-w-0 text-zinc-500">
                  {breadcrumbs.map((crumb, idx) => (
                    <span key={idx} className="flex items-center gap-2 min-w-0">
                      <span className="truncate">{crumb}</span>
                      <span aria-hidden="true">/</span>
                    </span>
                  ))}
                  <span className="font-semibold text-zinc-900 truncate">{title}</span>
                </div>
              ) : (
                <span className="font-semibold text-zinc-900 truncate">{title}</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">{primaryAction}</div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1200px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
