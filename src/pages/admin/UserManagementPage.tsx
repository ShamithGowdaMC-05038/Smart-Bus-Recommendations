import { useCallback, useEffect, useState } from 'react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import type { EnrichedBus, SafeUser, UserRole } from '../../types/transit';

export function UserManagementPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<SafeUser[]>([]);
  const [buses, setBuses] = useState<EnrichedBus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [userRes, busRes] = await Promise.all([api.getUsers(), api.getBuses()]);
      setUsers(userRes.users);
      setBuses(busRes.buses);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load user accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleUpdate = async (
    id: string,
    patch: { status?: 'active' | 'suspended'; role?: UserRole; assignedBusId?: string | null }
  ) => {
    setUpdatingId(id);
    setError(null);
    try {
      const res = await api.updateUser(id, patch);
      setUsers((prev) => prev.map((u) => (u.id === id ? res.user : u)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user account.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <DashboardShell
      title="User Account Management"
      subtitle="Manage passenger, driver, and administrator roles, bus assignments, and access status"
    >
      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3">User</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Assigned Bus (Drivers)</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Account Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id}>
                      <td className="px-5 py-3.5">
                        <p className="text-xs font-semibold text-slate-900">
                          {u.name} {isSelf ? '(You)' : ''}
                        </p>
                        <p className="text-[11px] text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <select
                          aria-label={`Role for ${u.name}`}
                          disabled={updatingId === u.id || isSelf}
                          value={u.role}
                          onChange={(e) => handleUpdate(u.id, { role: e.target.value as UserRole })}
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 disabled:opacity-50"
                        >
                          <option value="passenger">Passenger</option>
                          <option value="driver">Driver</option>
                          <option value="admin">Administrator</option>
                        </select>
                      </td>
                      <td className="px-5 py-3.5">
                        {u.role === 'driver' ? (
                          <select
                            aria-label={`Assigned bus for ${u.name}`}
                            disabled={updatingId === u.id}
                            value={u.assignedBusId ?? ''}
                            onChange={(e) =>
                              handleUpdate(u.id, { assignedBusId: e.target.value || null })
                            }
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800"
                          >
                            <option value="">Unassigned</option>
                            {buses.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.fleetCode} ({b.routeNumber})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold">
                        <span
                          className={u.status === 'active' ? 'text-emerald-700' : 'text-rose-700'}
                        >
                          {u.status === 'active' ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={updatingId === u.id || isSelf}
                          onClick={() =>
                            handleUpdate(u.id, {
                              status: u.status === 'active' ? 'suspended' : 'active',
                            })
                          }
                          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
                        >
                          {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </DashboardShell>
  );
}
