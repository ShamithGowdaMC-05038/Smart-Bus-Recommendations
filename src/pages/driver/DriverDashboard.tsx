import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Navigation } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { BangaloreBusMap } from '../../components/map/BangaloreBusMap';
import {
  BusStatusText,
  CrowdMeter,
  formatRelativeMinutes,
} from '../../components/ui/CrowdIndicator';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { api } from '../../services/api';
import type { BusStatus, EnrichedBus, ReportRecord, RouteSummary, StopRecord } from '../../types/transit';

export function DriverDashboard() {
  const [bus, setBus] = useState<EnrichedBus | null>(null);
  const [route, setRoute] = useState<RouteSummary | null>(null);
  const [stops, setStops] = useState<StopRecord[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);

  const [tripStatus, setTripStatus] = useState<BusStatus>('in_service');
  const [delayMinutes, setDelayMinutes] = useState(0);
  const [statusNote, setStatusNote] = useState('');
  const [targetStopIndex, setTargetStopIndex] = useState(0);
  const [deltaBoarded, setDeltaBoarded] = useState(5);
  const [deltaAlighted, setDeltaAlighted] = useState(3);

  const [loading, setLoading] = useState(true);
  const [savingStatus, setSavingStatus] = useState(false);
  const [updatingLocation, setUpdatingLocation] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAssignment = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDriverAssignment();
      setBus(res.bus);
      setRoute(res.route);
      setStops(res.stops);
      setReports(res.recentReports);
      setTripStatus(res.bus.status);
      setDelayMinutes(res.bus.delayMinutes);
      setTargetStopIndex(res.bus.currentStopIndex);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load driver assignment.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAssignment();
  }, [loadAssignment]);

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bus) return;
    setSavingStatus(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await api.updateDriverTripStatus({
        busId: bus.id,
        status: tripStatus,
        delayMinutes,
        note: statusNote.trim() || undefined,
      });
      setBus(res.bus);
      setStatusNote('');
      setFeedback(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update trip status.');
    } finally {
      setSavingStatus(false);
    }
  };

  const handleLocationUpdate = async (stopIdx: number) => {
    if (!bus) return;
    setUpdatingLocation(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await api.updateDriverLocation({
        busId: bus.id,
        stopIndex: stopIdx,
        deltaBoarded,
        deltaAlighted,
      });
      setBus(res.bus);
      setTargetStopIndex(res.bus.currentStopIndex);
      setFeedback(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update simulated location.');
    } finally {
      setUpdatingLocation(false);
    }
  };

  return (
    <DashboardShell
      title="Driver / Operator Console"
      subtitle="Manage assigned demonstration bus, update trip status, and simulate stop progression"
    >
      {error && <ErrorBanner message={error} onRetry={loadAssignment} />}

      {feedback && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-semibold text-teal-900"
        >
          <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {loading || !bus ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <>
          {/* Assigned Vehicle Summary */}
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">Assigned Vehicle</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900">{bus.fleetCode}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {bus.registrationNumber} · {bus.busType}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">Assigned Corridor</p>
              <p className="mt-1 font-mono text-lg font-bold text-teal-700">{bus.routeNumber}</p>
              <p className="text-xs text-slate-500 mt-0.5 truncate">{route?.name}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">Trip Status</p>
              <div className="mt-2">
                <BusStatusText status={bus.status} delayMinutes={bus.delayMinutes} />
              </div>
              <p className="text-xs text-slate-500 mt-1">Next: {bus.nextStopName}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">Estimated Onboard</p>
              <div className="mt-1.5">
                <CrowdMeter level={bus.crowd.level} occupancyPct={bus.crowd.occupancyPct} compact />
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Trip Status & Breakdown Broadcast */}
            <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Update Trip Status & Delay Advisory
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Delay or breakdown updates immediately notify passengers following Route{' '}
                  {bus.routeNumber}.
                </p>
              </div>

              <form onSubmit={handleStatusUpdate} className="space-y-4">
                <div>
                  <label
                    htmlFor="driver-status"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Operational Status
                  </label>
                  <select
                    id="driver-status"
                    value={tripStatus}
                    onChange={(e) => setTripStatus(e.target.value as BusStatus)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  >
                    <option value="in_service">In Service (On Schedule)</option>
                    <option value="delayed">Delayed (Traffic / Signal Congestion)</option>
                    <option value="breakdown">Breakdown (Service Halted)</option>
                    <option value="depot">Returned to Depot</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="driver-delay"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Estimated Delay (Minutes)
                  </label>
                  <input
                    id="driver-delay"
                    type="number"
                    min={0}
                    max={120}
                    value={delayMinutes}
                    onChange={(e) => setDelayMinutes(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="driver-note"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Passenger Advisory Note (Optional)
                  </label>
                  <textarea
                    id="driver-note"
                    rows={2}
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="e.g., Slow traffic approaching Bellandur flyover..."
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingStatus}
                  className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors disabled:opacity-60"
                >
                  {savingStatus ? 'Broadcasting Update...' : 'Update Trip Status'}
                </button>
              </form>

              {/* Simulated Location Controller */}
              <div className="border-t border-slate-200 pt-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Navigation className="h-4 w-4 text-teal-700" aria-hidden="true" />
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Simulate Stop Progression
                  </h3>
                </div>

                <div>
                  <label
                    htmlFor="driver-stop-select"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Move Bus to Demonstration Stop
                  </label>
                  <select
                    id="driver-stop-select"
                    value={targetStopIndex}
                    onChange={(e) => setTargetStopIndex(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    {stops.map((s, i) => (
                      <option key={s.id} value={i}>
                        Stop {i + 1}: {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="sim-boarded"
                      className="block text-[11px] font-semibold text-slate-600"
                    >
                      Door Counter +Boarded
                    </label>
                    <input
                      id="sim-boarded"
                      type="number"
                      min={0}
                      max={30}
                      value={deltaBoarded}
                      onChange={(e) => setDeltaBoarded(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sim-alighted"
                      className="block text-[11px] font-semibold text-slate-600"
                    >
                      Door Counter -Alighted
                    </label>
                    <input
                      id="sim-alighted"
                      type="number"
                      min={0}
                      max={30}
                      value={deltaAlighted}
                      onChange={(e) => setDeltaAlighted(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={updatingLocation}
                    onClick={() => handleLocationUpdate(targetStopIndex)}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Move to Selected Stop
                  </button>
                  <button
                    type="button"
                    disabled={updatingLocation || stops.length === 0}
                    onClick={() =>
                      handleLocationUpdate((bus.currentStopIndex + 1) % Math.max(1, stops.length))
                    }
                    className="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Advance Next Stop
                  </button>
                </div>
              </div>
            </section>

            {/* Right Column: Live Corridor Map + Bus Reports */}
            <div className="lg:col-span-7 space-y-6">
              <BangaloreBusMap
                buses={[bus]}
                stops={stops}
                selectedBusId={bus.id}
                routeStopIds={route?.stopIds}
                heightClass="h-[380px]"
              />

              <section className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Recent Passenger Reports on {bus.fleetCode}
                </h2>
                {reports.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    No passenger reports logged for your vehicle yet.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-slate-100">
                    {reports.slice(0, 5).map((r) => (
                      <li key={r.id} className="py-3 text-xs">
                        <div className="flex justify-between">
                          <span className="font-semibold text-slate-900 capitalize">
                            {r.reportType.replace(/_/g, ' ')}
                          </span>
                          <span className="font-mono text-slate-500">
                            {formatRelativeMinutes(r.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-600">{r.description}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </DashboardShell>
  );
}
