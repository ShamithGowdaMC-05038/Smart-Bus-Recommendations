import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { ErrorBanner } from '../../components/ui/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import type { CommutePreference, RouteSummary } from '../../types/transit';

export function UserProfilePage() {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [commutePreference, setCommutePreference] = useState<CommutePreference>(
    user?.commutePreference ?? 'balanced'
  );
  const [favoriteRouteIds, setFavoriteRouteIds] = useState<string[]>(user?.favoriteRouteIds ?? []);
  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getRoutes()
      .then((res) => setRoutes(res.routes))
      .catch(() => {});
  }, []);

  const toggleFavorite = (routeId: string) => {
    setFavoriteRouteIds((prev) =>
      prev.includes(routeId) ? prev.filter((id) => id !== routeId) : [...prev, routeId]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      await updateProfile({
        name: name.trim(),
        commutePreference,
        favoriteRouteIds,
      });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell
      title="User Profile & Commute Preferences"
      subtitle="Manage your display profile, recommendation priority, and saved Bengaluru corridors"
    >
      {error && <ErrorBanner message={error} />}

      {saved && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          Profile and commute preferences updated.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-5"
        >
          <div>
            <label htmlFor="profile-name" className="block text-xs font-semibold text-slate-700">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-slate-500">Email Address</p>
              <p className="mt-0.5 font-medium text-slate-900">{user?.email}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-slate-500">Assigned Role</p>
              <p className="mt-0.5 font-semibold text-teal-800 capitalize">{user?.role}</p>
            </div>
          </div>

          <div>
            <label htmlFor="profile-pref" className="block text-xs font-semibold text-slate-700">
              Default Smart Recommendation Priority
            </label>
            <select
              id="profile-pref"
              value={commutePreference}
              onChange={(e) => setCommutePreference(e.target.value as CommutePreference)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              <option value="less_crowded">Prefer Less Crowded Buses</option>
              <option value="balanced">Balanced (Arrival Time + Comfort)</option>
              <option value="fastest">Fastest Next Arrival</option>
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700">
              Favorite BMTC Demonstration Routes
            </span>
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {routes.map((route) => {
                const selected = favoriteRouteIds.includes(route.id);
                return (
                  <button
                    key={route.id}
                    type="button"
                    onClick={() => toggleFavorite(route.id)}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      selected
                        ? 'border-teal-600 bg-teal-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <p className="font-mono text-xs font-bold text-teal-700">
                      {route.routeNumber}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-slate-900 truncate">
                      {route.name}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>

        <aside className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4 h-fit">
          <h2 className="font-display text-base font-bold text-slate-900">Account Security</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your session uses a server-signed JSON Web Token held strictly in application memory
            (never stored in browser localStorage). Passwords are hashed on the server using bcrypt.
          </p>
          <div className="border-t border-slate-100 pt-3 text-xs text-slate-500">
            Member since:{' '}
            <span className="font-mono text-slate-800">
              {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Today'}
            </span>
          </div>
        </aside>
      </div>
    </DashboardShell>
  );
}
