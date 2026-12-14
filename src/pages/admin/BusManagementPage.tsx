import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { CrowdMeter } from '../../components/ui/CrowdIndicator';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { api } from '../../services/api';
import type { BusStatus, BusType, EnrichedBus, RouteSummary } from '../../types/transit';

export function BusManagementPage() {
  const [buses, setBuses] = useState<EnrichedBus[]>([]);
  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [registrationNumber, setRegistrationNumber] = useState('');
  const [fleetCode, setFleetCode] = useState('');
  const [routeId, setRouteId] = useState('');
  const [busType, setBusType] = useState<BusType>('Electric Non-AC');
  const [capacity, setCapacity] = useState(56);
  const [driverName, setDriverName] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [busRes, routeRes] = await Promise.all([api.getBuses(), api.getRoutes()]);
      setBuses(busRes.buses);
      setRoutes(routeRes.routes);
      setRouteId((prev) => prev || routeRes.routes[0]?.id || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load bus fleet.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateBus = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      await api.createBus({
        registrationNumber: registrationNumber.trim(),
        fleetCode: fleetCode.trim(),
        routeId,
        busType,
        capacity,
        driverName: driverName.trim() || 'Assigned Operator',
      });
      setRegistrationNumber('');
      setFleetCode('');
      setDriverName('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add bus.');
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (id: string, status: BusStatus) => {
    try {
      await api.updateBus(id, { status, delayMinutes: status === 'in_service' ? 0 : 8 });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update bus status.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteBus(id);
      setBuses((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove bus.');
    }
  };

  return (
    <DashboardShell
      title="Bus Fleet Management"
      subtitle="Add demonstration vehicles, assign routes, and control operational service status"
    >
      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {/* Add Bus Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-display text-base font-bold text-slate-900">
          Add Demonstration Bus to Fleet
        </h2>
        <form
          onSubmit={handleCreateBus}
          className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6"
        >
          <div>
            <label htmlFor="bus-reg" className="block text-xs font-semibold text-slate-700">
              Registration No.
            </label>
            <input
              id="bus-reg"
              type="text"
              required
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              placeholder="KA-01-FA-8821"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label htmlFor="bus-code" className="block text-xs font-semibold text-slate-700">
              Fleet Code
            </label>
            <input
              id="bus-code"
              type="text"
              required
              value={fleetCode}
              onChange={(e) => setFleetCode(e.target.value)}
              placeholder="NB-500D-05"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label htmlFor="bus-route" className="block text-xs font-semibold text-slate-700">
              Route
            </label>
            <select
              id="bus-route"
              value={routeId}
              onChange={(e) => setRouteId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.routeNumber} — {r.origin}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="bus-type" className="block text-xs font-semibold text-slate-700">
              Fleet Class
            </label>
            <select
              id="bus-type"
              value={busType}
              onChange={(e) => setBusType(e.target.value as BusType)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="Electric Non-AC">Electric Non-AC</option>
              <option value="Vajra AC">Vajra AC</option>
              <option value="Vayu Vajra AC">Vayu Vajra AC</option>
              <option value="Ordinary">Ordinary</option>
            </select>
          </div>
          <div>
            <label htmlFor="bus-driver" className="block text-xs font-semibold text-slate-700">
              Driver & Capacity
            </label>
            <div className="mt-1 flex gap-1.5">
              <input
                id="bus-driver"
                type="text"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder="Driver"
                className="w-2/3 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                aria-label="Bus capacity"
                type="number"
                min={25}
                max={100}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-1/3 rounded-lg border border-slate-300 px-2 py-2 font-mono text-xs"
              />
            </div>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {creating ? 'Adding...' : 'Add Bus'}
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
                  <th className="px-5 py-3">Fleet Code</th>
                  <th className="px-5 py-3">Route & Class</th>
                  <th className="px-5 py-3">Driver</th>
                  <th className="px-5 py-3">Occupancy</th>
                  <th className="px-5 py-3">Service Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {buses.map((bus) => (
                  <tr key={bus.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-xs font-bold text-slate-900">{bus.fleetCode}</p>
                      <p className="text-[11px] text-slate-500">{bus.registrationNumber}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-xs font-bold text-teal-700">{bus.routeNumber}</p>
                      <p className="text-[11px] text-slate-500">
                        {bus.busType} · Cap {bus.capacity}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">{bus.driverName}</td>
                    <td className="px-5 py-3.5">
                      <CrowdMeter
                        level={bus.crowd.level}
                        occupancyPct={bus.crowd.occupancyPct}
                        compact
                      />
                    </td>
                    <td className="px-5 py-3.5">
                      <select
                        aria-label={`Change status for ${bus.fleetCode}`}
                        value={bus.status}
                        onChange={(e) => handleStatusChange(bus.id, e.target.value as BusStatus)}
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                      >
                        <option value="in_service">In Service</option>
                        <option value="delayed">Delayed</option>
                        <option value="breakdown">Breakdown</option>
                        <option value="depot">Depot</option>
                      </select>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        aria-label={`Delete bus ${bus.fleetCode}`}
                        onClick={() => handleDelete(bus.id)}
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
