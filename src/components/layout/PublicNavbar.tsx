import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function PublicNavbar() {
  const { user } = useAuth();

  const dashboardHref =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'driver'
      ? '/driver/dashboard'
      : '/passenger/dashboard';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          NammaBus
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <a
            href="/#capabilities"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Capabilities
          </a>
          <a
            href="/#corridors"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Corridors
          </a>
          <a
            href="/#roles"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Workspaces
          </a>
          <Link
            to="/login"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Sign In
          </Link>
        </nav>

        <div className="flex items-center shrink-0">
          <Link
            to={user ? dashboardHref : '/login'}
            className="rounded-lg bg-teal-700 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 transition-colors whitespace-nowrap shrink-0"
          >
            {user ? 'Open Workspace' : 'Launch Platform'}
          </Link>
        </div>
      </div>
    </header>
  );
}
