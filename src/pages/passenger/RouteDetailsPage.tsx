import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { BangaloreBusMap } from '../../components/map/BangaloreBusMap';
import {
  BusStatusText,
  CrowdMeter,
  formatRelativeMinutes,
} from '../../components/ui/CrowdIndicator';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { api } from '../../services/api';
import type {
  DemandSlot,
  EnrichedBus,
  ReportRecord,
  RouteSummary,
  StopRecord,
} from '../../types/transit';

export function RouteDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [route, setRoute] = useState<RouteSummary | null>(null);
  const [stops, setStops] = useState<StopRecord[]>([]);
  const [buses, setBuses] = useState<EnrichedBus[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [demand, setDemand] = useState<DemandSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getRouteDetail(id);
      setRoute(res.route);
      setStops(res.stops);
      setBuses(res.buses);
      setReports(res.recentReports);
      setDemand(res.demandForecast);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load route details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  return (
    <DashboardShell
      title={route ? `Route ${route.routeNumber} — ${route.name}` : 'Route Details'}
      subtitle={route ? `${route.corridor} · ${route.fareRangeInr}` : 'Corridor schedule and stops'}
      action={
        <Link
          to="/passenger/search"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          All Routes
        </Link>
      }
    >
      {error && <ErrorBanner message={error} onRetry={loadDetail} />}

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : !route ? (
        <EmptyState
          title="Route not found"
          description="The requested BMTC demonstration route does not exist."
        />
      ) : (
        <>
          {/* Route Stats Strip */}
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Corridor Distance</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {route.distanceKm} km
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Typical Journey Time</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {route.estimatedDurationMin} min
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Scheduled Headway</p>
              <p className="mt-1 font-mono text-xl font-bold text-teal-700 tabular-nums">
                Every {route.frequencyMin} min
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Estimated Fare</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {route.fareRangeInr}
              </p>
            </div>
          </section>

          {/* Map & Ordered Stops */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <BangaloreBusMap
                buses={buses}
                stops={stops}
                routeStopIds={route.stopIds}
                heightClass="h-[400px]"
              />
            </div>

            <section className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-display text-base font-bold text-slate-900">
                Ordered Stop Sequence ({stops.length})
              </h2>
              <ol className="mt-4 space-y-3">
                {stops.map((stop, idx) => (
                  <li
                    key={stop.id}
                    className="flex items-start gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0"
                  >
                    <span className="font-mono text-xs font-bold text-teal-700 tabular-nums mt-0.5">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{stop.name}</p>
                      <p className="text-xs text-slate-500">
                        {stop.code} · {stop.area} · {stop.shelterType}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          {/* Active Buses on Route */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="font-display text-base font-bold text-slate-900">
                Active Demonstration Buses on {route.routeNumber}
              </h2>
              <Link
                to="/passenger/report"
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                Submit crowd report
              </Link>
            </div>
            {buses.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                No active buses currently deployed on this route.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-5 py-3">Fleet Code</th>
                      <th className="px-5 py-3">Type</th>
                      <th className="px-5 py-3">Next Stop</th>
                      <th className="px-5 py-3 text-right">ETA</th>
                      <th className="px-5 py-3">Crowd</th>
                      <th className="px-5 py-3 text-right">Reliability</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {buses.map((bus) => (
                      <tr key={bus.id}>
                        <td className="px-5 py-3.5">
                          <p className="font-mono text-xs font-bold text-slate-900">
                            {bus.fleetCode}
                          </p>
                          <p className="text-xs text-slate-500">{bus.registrationNumber}</p>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-700">{bus.busType}</td>
                        <td className="px-5 py-3.5">
                          <p className="text-xs font-medium text-slate-900">{bus.nextStopName}</p>
                          <BusStatusText status={bus.status} delayMinutes={bus.delayMinutes} />
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold tabular-nums">
                          {bus.etaNextStopMin} min
                        </td>
                        <td className="px-5 py-3.5">
                          <CrowdMeter
                            level={bus.crowd.level}
                            occupancyPct={bus.crowd.occupancyPct}
                            compact
                          />
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums">
                          {bus.crowd.reliabilityScore}% ({bus.crowd.reliabilityLabel})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Demand Curve & Recent Reports */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-display text-base font-bold text-slate-900">
                Predicted Hourly Passenger Demand (06:00 – 22:00)
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Modeled demand index combining corridor rush-hour profiles and recent reports
              </p>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={demand} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="hourLabel" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="predictedDemandIndex"
                      name="Demand Index (%)"
                      stroke="#0f766e"
                      fill="#ccfbf1"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-display text-base font-bold text-slate-900">
                Recent Passenger Reports
              </h2>
              {reports.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  No recent passenger reports for this corridor.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {reports.slice(0, 5).map((r) => (
                    <li
                      key={r.id}
                      className="border-b border-slate-100 pb-3 last:border-0 last:pb-0 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 capitalize">
                          {r.reportType.replace(/_/g, ' ')}
                        </span>
                        <span className="font-mono text-slate-500 tabular-nums">
                          {formatRelativeMinutes(r.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-600">{r.description}</p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        By {r.userName} · Status: {r.status.replace(/_/g, ' ')}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </DashboardShell>
  );
}
