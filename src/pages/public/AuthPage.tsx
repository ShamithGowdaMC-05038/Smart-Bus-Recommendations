import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { ErrorBanner } from '../../components/ui/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';

type AuthTab = 'login' | 'register' | 'admin';

export function AuthPage({ defaultMode = 'login' }: { defaultMode?: AuthTab }) {
  const [searchParams] = useSearchParams();
  const initialMode = (searchParams.get('mode') as AuthTab | null) ?? defaultMode;

  const [tab, setTab] = useState<AuthTab>(
    initialMode === 'register' || initialMode === 'admin' ? initialMode : 'login'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'passenger' | 'driver'>('passenger');
  const [passcode, setPasscode] = useState('');

  const [bootstrapStatus, setBootstrapStatus] = useState<{
    hasAdmin: boolean;
    adminPasscodeConfigured: boolean;
    storage: { mode: string; detail: string };
  } | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { login, register, claimAdmin, startDemoSession } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api
      .getBootstrapStatus()
      .then(setBootstrapStatus)
      .catch(() => {});
  }, []);

  const redirectByRole = (userRole: string) => {
    if (userRole === 'admin') navigate('/admin/dashboard');
    else if (userRole === 'driver') navigate('/driver/dashboard');
    else navigate('/passenger/dashboard');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (tab === 'login') {
        const u = await login(email, password);
        redirectByRole(u.role);
      } else if (tab === 'register') {
        const u = await register({ name, email, password, role });
        redirectByRole(u.role);
      } else {
        const u = await claimAdmin({
          name,
          email,
          password,
          passcode: passcode || undefined,
        });
        redirectByRole(u.role);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoRole: 'passenger' | 'driver') => {
    setError(null);
    setSubmitting(true);
    try {
      const u = await startDemoSession(demoRole);
      redirectByRole(u.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                {tab === 'login'
                  ? 'Sign in to NammaBus'
                  : tab === 'register'
                  ? 'Create a Commuter or Driver Account'
                  : 'First-Run Administrator Setup'}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                JWT-authenticated access with bcrypt password hashing.
              </p>
            </div>
          </div>

          {/* Segmented Tabs */}
          <div className="mt-6 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1" role="tablist">
            {(
              [
                { id: 'login', label: 'Sign In' },
                { id: 'register', label: 'Register' },
                { id: 'admin', label: 'Admin Setup' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => {
                  setTab(item.id);
                  setError(null);
                }}
                className={`rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-5">
              <ErrorBanner message={error} />
            </div>
          )}

          {tab === 'admin' && bootstrapStatus?.hasAdmin && !bootstrapStatus.adminPasscodeConfigured ? (
            <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-teal-700" />
                <span>Administrator Account Already Claimed</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600">
                An administrator account is already registered. Switch to the Sign In tab and log in
                with your administrator email and password.
              </p>
              <button
                type="button"
                onClick={() => setTab('login')}
                className="mt-3 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Go to Sign In
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {tab !== 'login' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Arjun Deshmukh"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Password {tab !== 'login' && <span className="font-normal text-slate-500">(min. 8 characters)</span>}
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={tab === 'login' ? 1 : 8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              {tab === 'register' && (
                <div>
                  <label htmlFor="auth-role" className="block text-xs font-semibold text-slate-700">
                    Account Role
                  </label>
                  <select
                    id="auth-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'passenger' | 'driver')}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  >
                    <option value="passenger">Passenger (Commuter)</option>
                    <option value="driver">Driver / Transport Operator</option>
                  </select>
                </div>
              )}

              {tab === 'admin' && bootstrapStatus?.adminPasscodeConfigured && (
                <div>
                  <label
                    htmlFor="auth-passcode"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Server Admin Passcode
                  </label>
                  <input
                    id="auth-passcode"
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Configured in ADMIN_PASSCODE secret"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
              )}

              {tab === 'admin' && !bootstrapStatus?.adminPasscodeConfigured && (
                <p className="text-xs text-slate-600 leading-relaxed">
                  No administrator account has been claimed yet. Creating the initial Administrator
                  account hashes your chosen password with bcrypt and locks this setup form.
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors disabled:opacity-60"
              >
                {submitting
                  ? 'Please wait...'
                  : tab === 'login'
                  ? 'Sign In'
                  : tab === 'register'
                  ? 'Create Account'
                  : 'Claim Administrator Account'}
              </button>
            </form>
          )}

          {/* Scoped Demonstration Sessions */}
          <div className="mt-8 border-t border-slate-200 pt-6">
            <p className="text-xs font-semibold text-slate-700">
              Instant Demonstration Sessions (No Credentials Required)
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Explore live Bengaluru demonstration workflows as a commuter or bus operator.
            </p>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoLogin('passenger')}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                Demo Passenger (Ananya Rao)
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoLogin('driver')}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                Demo Driver (Ramesh Gowda)
              </button>
            </div>
          </div>

          <div className="mt-6 text-center text-xs text-slate-500">
            <Link to="/" className="hover:text-slate-900">
              Return to NammaBus Home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
