import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, RefreshCw } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { BangaloreBusMap } from '../../components/map/BangaloreBusMap';
import { BusStatusText, CrowdMeter } from '../../components/ui/CrowdIndicator';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { api } from '../../services/api';
import type { EnrichedBus, RouteSummary, StopRecord } from '../../types/transit';

export function LiveTrackingPage() {
  const [buses, setBuses] = useState<EnrichedBus[]>([]);
  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [stops, setStops] = useState<StopRecord[]>([]);
  const [routeFilter, setRouteFilter] = useState('all');
  const [selectedBusId, setSelectedBusId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [simNote, setSimNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [busRes, routeRes, stopRes] = await Promise.all([
        api.getBuses(),
        api.getRoutes(),
        api.getStops(),
      ]);
      setBuses(busRes.buses);
      setRoutes(routeRes.routes);
      setStops(stopRes.stops);
      setSelectedBusId((prev) => prev ?? busRes.buses[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load live tracking data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSimulateStep = async () => {
    setSimulating(true);
    setError(null);
    try {
      const res = await api.simulateFleetStep();
      setBuses(res.buses);
      setSimNote(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to advance fleet simulation.');
    } finally {
      setSimulating(false);
    }
  };

  const visibleBuses =
    routeFilter === 'all' ? buses : buses.filter((b) => b.routeId === routeFilter);
  const selectedRoute =
    routeFilter !== 'all' ? routes.find((r) => r.id === routeFilter) : undefined;
  const selectedBus =
    visibleBuses.find((b) => b.id === selectedBusId) ?? visibleBuses[0] ?? null;

  return (
    <DashboardShell
      title="Live Bus Tracking"
      subtitle="Simulated Bengaluru GPS telemetry overlaid on OpenStreetMap"
      action={
        <button
          type="button"
          disabled={simulating}
          onClick={handleSimulateStep}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {simulating ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          {simulating ? 'Updating...' : 'Advance Demo GPS'}
        </button>
      }
    >
      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {simNote && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900">
          {simNote}
        </div>
      )}

      {/* Corridor Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by route">
          <button
            type="button"
            onClick={() => setRouteFilter('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              routeFilter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Routes ({buses.length})
          </button>
          {routes.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRouteFilter(r.id)}
              className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-colors whitespace-nowrap ${
                routeFilter === r.id
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {r.routeNumber}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <BangaloreBusMap
              buses={visibleBuses}
              stops={stops}
              selectedBusId={selectedBus?.id}
              routeStopIds={selectedRoute?.stopIds}
              onSelectBus={(bus) => setSelectedBusId(bus.id)}
              heightClass="h-[520px]"
            />
          </div>

          <aside className="lg:col-span-4 space-y-4">
            {selectedBus && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-bold text-teal-700">
                      Route {selectedBus.routeNumber} · {selectedBus.fleetCode}
                    </p>
                    <h2 className="mt-1 font-display text-base font-bold text-slate-900">
                      {selectedBus.routeName}
                    </h2>
                  </div>
                  <BusStatusText
                    status={selectedBus.status}
                    delayMinutes={selectedBus.delayMinutes}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 border-y border-slate-100 py-3 text-xs">
                  <div>
                    <p className="text-slate-500">Next Stop</p>
                    <p className="mt-0.5 font-semibold text-slate-900">
                      {selectedBus.nextStopName}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Estimated Arrival</p>
                    <p className="mt-0.5 font-mono font-bold text-teal-700 tabular-nums">
                      {selectedBus.etaNextStopMin} min
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Simulated Speed</p>
                    <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                      {selectedBus.speedKmh} km/h
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Coordinates</p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-700 tabular-nums">
                      {selectedBus.currentLat.toFixed(4)}, {selectedBus.currentLng.toFixed(4)}
                    </p>
                  </div>
                </div>

                <div>
                  <CrowdMeter
                    level={selectedBus.crowd.level}
                    occupancyPct={selectedBus.crowd.occupancyPct}
                  />
                  <p className="mt-2 text-xs text-slate-600 tabular-nums">
                    Est. {selectedBus.crowd.estimatedPassengers}/{selectedBus.capacity} onboard ·
                    Reliability {selectedBus.crowd.reliabilityScore}% (
                    {selectedBus.crowd.reliabilityLabel})
                  </p>
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <Link
                    to={`/passenger/routes/${selectedBus.routeId}`}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-center text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Route Details
                  </Link>
                  <Link
                    to={`/passenger/report?busId=${selectedBus.id}`}
                    className="flex-1 rounded-lg bg-teal-700 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    Report Status
                  </Link>
                </div>
              </div>
            )}

            {/* Quick Bus Picker List */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-200 px-4 py-3">
                <h3 className="text-xs font-bold text-slate-900">
                  Tracked Vehicles ({visibleBuses.length})
                </h3>
              </div>
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                {visibleBuses.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBusId(b.id)}
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      selectedBus?.id === b.id ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-slate-900">
                        {b.routeNumber} · {b.fleetCode}
                      </span>
                      <span className="font-mono text-teal-700 tabular-nums">
                        {b.etaNextStopMin}m
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                      Next: {b.nextStopName} · {b.crowd.occupancyPct}% crowd
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}
    </DashboardShell>
  );
}
