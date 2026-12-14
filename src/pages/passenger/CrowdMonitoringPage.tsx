import { useCallback, useEffect, useState } from 'react';
import { Camera, ShieldCheck } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { CrowdMeter, formatRelativeMinutes } from '../../components/ui/CrowdIndicator';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { api } from '../../services/api';
import type { CrowdLevel, EnrichedBus } from '../../types/transit';

export function CrowdMonitoringPage() {
  const [buses, setBuses] = useState<EnrichedBus[]>([]);
  const [levelFilter, setLevelFilter] = useState<'all' | CrowdLevel>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sensorFeedback, setSensorFeedback] = useState<string | null>(null);
  const [sendingBusId, setSendingBusId] = useState<string | null>(null);

  const loadBuses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getBuses();
      setBuses(res.buses);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load crowd telemetry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBuses();
  }, [loadBuses]);

  const handleSimulateSensorPulse = async (bus: EnrichedBus, boarded: number, alighted: number) => {
    setSendingBusId(bus.id);
    setSensorFeedback(null);
    try {
      await api.sendCameraTelemetry(bus.id, boarded, alighted);
      await loadBuses();
      setSensorFeedback(
        `Simulated anonymous edge door pulse recorded for ${bus.fleetCode} (+${boarded} boarded, -${alighted} alighted). Zero biometric or image data captured.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sensor simulation failed.');
    } finally {
      setSendingBusId(null);
    }
  };

  const visibleBuses =
    levelFilter === 'all' ? buses : buses.filter((b) => b.crowd.level === levelFilter);

  return (
    <DashboardShell
      title="Crowd Intelligence & Privacy-Preserving Sensors"
      subtitle="Multi-source occupancy fusion, reliability scoring, and extensible anonymous door counters"
    >
      {error && <ErrorBanner message={error} onRetry={loadBuses} />}

      {sensorFeedback && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-medium text-teal-900">
          {sensorFeedback}
        </div>
      )}

      {/* Privacy-Preserving Architecture Callout */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Camera className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <h2>Future Camera Integration: Privacy-Preserving Edge Counter Module</h2>
            </div>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
              Designed for future BMTC onboard hardware integration using overhead doorway counters
              that emit only anonymous boarding/alighting integers. Facial recognition, frame
              storage, and passenger identification are explicitly prohibited at both schema and API
              validation layers.
            </p>
          </div>
          <div className="shrink-0 text-xs text-slate-700 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Facial Recognition: Disabled</span>
            </div>
            <p className="text-slate-500">PII Stored: None · Mode: Simulated Edge Counts</p>
          </div>
        </div>
      </section>

      {/* Crowd Filter Controls */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: 'All Levels' },
            { id: 'low', label: 'Low Crowd' },
            { id: 'moderate', label: 'Moderate' },
            { id: 'high', label: 'High' },
            { id: 'very_high', label: 'Very High' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setLevelFilter(tab.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              levelFilter === tab.id
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {visibleBuses.map((bus) => (
            <article
              key={bus.id}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-bold text-teal-700">
                    {bus.routeNumber} · {bus.fleetCode}
                  </p>
                  <h3 className="mt-0.5 font-display text-base font-bold text-slate-900">
                    {bus.routeName}
                  </h3>
                </div>
                <div className="text-right font-mono text-xs tabular-nums">
                  <p className="font-semibold text-slate-900">
                    Reliability {bus.crowd.reliabilityScore}%
                  </p>
                  <p className="text-slate-500">{bus.crowd.reliabilityLabel} confidence</p>
                </div>
              </div>

              <CrowdMeter level={bus.crowd.level} occupancyPct={bus.crowd.occupancyPct} />

              {/* Reliability Breakdown */}
              <div className="grid grid-cols-3 gap-3 border-y border-slate-100 py-3 text-xs">
                <div>
                  <p className="text-slate-500">Freshness</p>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                    {bus.crowd.freshnessScore}%
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Consistency</p>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                    {bus.crowd.consistencyScore}%
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Recent Reports</p>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                    {bus.crowd.reportCountRecent} active
                  </p>
                </div>
              </div>

              {/* Privacy-Preserving Edge Counter Readout */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="text-slate-600">
                  <span className="font-mono font-semibold text-slate-900">
                    {bus.cameraTelemetry.sensorId}
                  </span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    In {bus.cameraTelemetry.boardedCount} / Out {bus.cameraTelemetry.alightedCount} /
                    Onboard {bus.cameraTelemetry.estimatedOnboard}
                  </span>
                  <span className="block text-[11px] text-slate-500 mt-0.5">
                    Synced {formatRelativeMinutes(bus.cameraTelemetry.lastSyncedAt)} · Simulated
                    aggregated count
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={sendingBusId === bus.id}
                    onClick={() => handleSimulateSensorPulse(bus, 5, 1)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                  >
                    Sim +5 Board
                  </button>
                  <button
                    type="button"
                    disabled={sendingBusId === bus.id}
                    onClick={() => handleSimulateSensorPulse(bus, 0, 6)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                  >
                    Sim -6 Alight
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
