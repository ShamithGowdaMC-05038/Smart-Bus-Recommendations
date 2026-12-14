import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { api } from '../../services/api';
import type { StopRecord } from '../../types/transit';

export function StopManagementPage() {
  const [stops, setStops] = useState<StopRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [lat, setLat] = useState(12.965);
  const [lng, setLng] = useState(77.61);
  const [shelterType, setShelterType] = useState<'TTMC Hub' | 'Smart Shelter' | 'Standard Stop'>(
    'Smart Shelter'
  );

  const loadStops = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getStops();
      setStops(res.stops);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load stops.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStops();
  }, [loadStops]);

  const handleCreateStop = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      await api.createStop({
        code: code.trim(),
        name: name.trim(),
        area: area.trim(),
        lat,
        lng,
        shelterType,
      });
      setCode('');
      setName('');
      setArea('');
      await loadStops();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add stop.');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteStop(id);
      setStops((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete stop.');
    }
  };

  return (
    <DashboardShell
      title="Stop Management"
      subtitle="Manage Bengaluru bus stop coordinates, TTMC hubs, and smart shelter metadata"
    >
      {error && <ErrorBanner message={error} onRetry={loadStops} />}

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-display text-base font-bold text-slate-900">Add Bengaluru Bus Stop</h2>
        <form
          onSubmit={handleCreateStop}
          className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6"
        >
          <div>
            <label htmlFor="stop-code" className="block text-xs font-semibold text-slate-700">
              Stop Code
            </label>
            <input
              id="stop-code"
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="HSR-16"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label htmlFor="stop-name" className="block text-xs font-semibold text-slate-700">
              Stop Name
            </label>
            <input
              id="stop-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="HSR BDA Complex"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label htmlFor="stop-area" className="block text-xs font-semibold text-slate-700">
              Locality / Area
            </label>
            <input
              id="stop-area"
              type="text"
              required
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="HSR Layout"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="stop-lat" className="block text-xs font-semibold text-slate-700">
                Lat
              </label>
              <input
                id="stop-lat"
                type="number"
                step="0.0001"
                value={lat}
                onChange={(e) => setLat(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="stop-lng" className="block text-xs font-semibold text-slate-700">
                Lng
              </label>
              <input
                id="stop-lng"
                type="number"
                step="0.0001"
                value={lng}
                onChange={(e) => setLng(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 font-mono text-xs"
              />
            </div>
          </div>
          <div>
            <label htmlFor="stop-shelter" className="block text-xs font-semibold text-slate-700">
              Shelter Class
            </label>
            <select
              id="stop-shelter"
              value={shelterType}
              onChange={(e) =>
                setShelterType(e.target.value as 'TTMC Hub' | 'Smart Shelter' | 'Standard Stop')
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="TTMC Hub">TTMC Hub</option>
              <option value="Smart Shelter">Smart Shelter</option>
              <option value="Standard Stop">Standard Stop</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {creating ? 'Adding...' : 'Add Stop'}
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
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Stop Name</th>
                  <th className="px-5 py-3">Area</th>
                  <th className="px-5 py-3">Shelter</th>
                  <th className="px-5 py-3 text-right">Coordinates</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stops.map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3 font-mono text-xs font-bold text-teal-700">{s.code}</td>
                    <td className="px-5 py-3 text-xs font-semibold text-slate-900">{s.name}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{s.area}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{s.shelterType}</td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                      {s.lat.toFixed(4)}, {s.lng.toFixed(4)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        aria-label={`Delete stop ${s.code}`}
                        onClick={() => handleDelete(s.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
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
