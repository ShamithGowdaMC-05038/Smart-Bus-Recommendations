import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { api } from '../../services/api';
import type { RouteSummary, StopRecord } from '../../types/transit';

export function RouteManagementPage() {
  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [stops, setStops] = useState<StopRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [routeNumber, setRouteNumber] = useState('');
  const [name, setName] = useState('');
  const [corridor, setCorridor] = useState('');
  const [fareRangeInr, setFareRangeInr] = useState('₹15 – ₹45');
  const [distanceKm, setDistanceKm] = useState(18);
  const [estimatedDurationMin, setEstimatedDurationMin] = useState(48);
  const [frequencyMin, setFrequencyMin] = useState(10);
  const [selectedStopIds, setSelectedStopIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [routeRes, stopRes] = await Promise.all([api.getRoutes(), api.getStops()]);
      setRoutes(routeRes.routes);
      setStops(stopRes.stops);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load routes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleStop = (stopId: string) => {
    setSelectedStopIds((prev) =>
      prev.includes(stopId) ? prev.filter((id) => id !== stopId) : [...prev, stopId]
    );
  };

  const handleCreateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedStopIds.length < 2) {
      setError('Select at least 2 stops to form a corridor route.');
      return;
    }
    setCreating(true);
    setError(null);
    try {
      await api.createRoute({
        routeNumber: routeNumber.trim(),
        name: name.trim(),
        corridor: corridor.trim(),
        fareRangeInr: fareRangeInr.trim(),
        stopIds: selectedStopIds,
        distanceKm,
        estimatedDurationMin,
        frequencyMin,
      });
      setRouteNumber('');
      setName('');
      setCorridor('');
      setSelectedStopIds([]);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create route.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (route: RouteSummary) => {
    try {
      await api.updateRoute(route.id, { active: !route.active });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update route.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteRoute(id);
      setRoutes((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete route.');
    }
  };

  return (
    <DashboardShell
      title="Route Management"
      subtitle="Configure Bengaluru BMTC demonstration corridors, stop sequences, and scheduled headways"
    >
      {error && <ErrorBanner message={error} onRetry={loadData} />}

      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="font-display text-base font-bold text-slate-900">Create New Route</h2>
        <form onSubmit={handleCreateRoute} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="rt-num" className="block text-xs font-semibold text-slate-700">
                Route Number
              </label>
              <input
                id="rt-num"
                type="text"
                required
                value={routeNumber}
                onChange={(e) => setRouteNumber(e.target.value)}
                placeholder="e.g., 500-K"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="rt-name" className="block text-xs font-semibold text-slate-700">
                Route Name
              </label>
              <input
                id="rt-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Hebbal to Electronic City"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="rt-corridor" className="block text-xs font-semibold text-slate-700">
                Corridor Name
              </label>
              <input
                id="rt-corridor"
                type="text"
                required
                value={corridor}
                onChange={(e) => setCorridor(e.target.value)}
                placeholder="Outer Ring Road South"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="rt-km" className="block text-xs font-semibold text-slate-700">
                  Km
                </label>
                <input
                  id="rt-km"
                  type="number"
                  min={2}
                  max={120}
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label htmlFor="rt-min" className="block text-xs font-semibold text-slate-700">
                  Min
                </label>
                <input
                  id="rt-min"
                  type="number"
                  min={10}
                  max={200}
                  value={estimatedDurationMin}
                  onChange={(e) => setEstimatedDurationMin(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label htmlFor="rt-freq" className="block text-xs font-semibold text-slate-700">
                  Freq
                </label>
                <input
                  id="rt-freq"
                  type="number"
                  min={4}
                  max={60}
                  value={frequencyMin}
                  onChange={(e) => setFrequencyMin(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 font-mono text-xs"
                />
              </div>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700">
              Select Stops in Corridor Order ({selectedStopIds.length} selected)
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {stops.map((s) => {
                const idx = selectedStopIds.indexOf(s.id);
                const active = idx !== -1;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleStop(s.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                      active
                        ? 'border-teal-600 bg-teal-50 text-teal-900 font-semibold'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {active ? `${idx + 1}. ` : ''}
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              aria-label="Fare range in INR"
              type="text"
              value={fareRangeInr}
              onChange={(e) => setFareRangeInr(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs w-44"
            />
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {creating ? 'Creating...' : 'Create Route'}
            </button>
          </div>
        </form>
      </section>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3">Route</th>
                  <th className="px-5 py-3">Corridor</th>
                  <th className="px-5 py-3 text-right">Stops</th>
                  <th className="px-5 py-3 text-right">Headway</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {routes.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-xs font-bold text-teal-700">{r.routeNumber}</p>
                      <p className="text-xs font-semibold text-slate-900">{r.name}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">{r.corridor}</td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums">
                      {r.stopIds.length}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums">
                      {r.frequencyMin} min
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(r)}
                        className={`text-xs font-semibold ${
                          r.active ? 'text-emerald-700' : 'text-slate-500'
                        } hover:underline`}
                      >
                        {r.active ? 'Active' : 'Paused'}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        aria-label={`Delete route ${r.routeNumber}`}
                        onClick={() => handleDelete(r.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </DashboardShell>
  );
}
