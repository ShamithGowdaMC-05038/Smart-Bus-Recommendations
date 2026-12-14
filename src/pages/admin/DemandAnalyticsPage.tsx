import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { api } from '../../services/api';
import type { RouteDemandSummary } from '../../types/transit';

export function DemandAnalyticsPage() {
  const [routes, setRoutes] = useState<RouteDemandSummary[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDemandAnalytics();
      setRoutes(res.routes);
      setSelectedRouteId((prev) => prev || res.routes[0]?.routeId || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load demand analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const activeRoute = routes.find((r) => r.routeId === selectedRouteId) ?? routes[0] ?? null;

  return (
    <DashboardShell
      title="Passenger Demand Prediction & Corridor Analytics"
      subtitle="Hourly ridership forecasts and headway optimization across Bengaluru corridors"
    >
      {error && <ErrorBanner message={error} onRetry={loadAnalytics} />}

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <>
          {/* Corridor Comparison Chart */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-900">
              Estimated Daily Ridership by Corridor (Demonstration Model)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Aggregate projected daily boardings (06:00 – 22:00) across active demonstration routes
            </p>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={routes} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="routeNumber" tick={{ fontSize: 12, fill: '#334155' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar
                    dataKey="dailyEstimatedRiders"
                    name="Projected Daily Riders"
                    fill="#0f766e"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Route-Specific Hourly Demand Curve */}
          {activeRoute && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Hourly Demand Curve: Route {activeRoute.routeNumber}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {activeRoute.routeName} · Peak Window: {activeRoute.peakHour} (
                    {activeRoute.peakDemandIndex}% demand index)
                  </p>
                </div>

                <div>
                  <label htmlFor="demand-route-picker" className="sr-only">
                    Select Route
                  </label>
                  <select
                    id="demand-route-picker"
                    value={activeRoute.routeId}
                    onChange={(e) => setSelectedRouteId(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
                  >
                    {routes.map((r) => (
                      <option key={r.routeId} value={r.routeId}>
                        {r.routeNumber} — {r.corridor}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={activeRoute.slots}
                    margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="hourLabel" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="predictedDemandIndex"
                      name="Demand Index (%)"
                      stroke="#0f766e"
                      fill="#99f6e4"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Corridor Summary Table */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="font-display text-base font-bold text-slate-900">
                Corridor Peak Demand & Headway Table
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-5 py-3">Route</th>
                    <th className="px-5 py-3">Corridor</th>
                    <th className="px-5 py-3 text-right">Peak Hour</th>
                    <th className="px-5 py-3 text-right">Peak Index</th>
                    <th className="px-5 py-3 text-right">Mean Index</th>
                    <th className="px-5 py-3 text-right">Est. Daily Riders</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {routes.map((r) => (
                    <tr key={r.routeId}>
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-teal-700">
                        {r.routeNumber}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">{r.corridor}</td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums">
                        {r.peakHour}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold text-amber-700 tabular-nums">
                        {r.peakDemandIndex}%
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums">
                        {r.avgDemandIndex}%
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {r.dailyEstimatedRiders.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </DashboardShell>
  );
}
