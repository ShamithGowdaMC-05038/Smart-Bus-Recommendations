import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Sparkles } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { api } from '../../services/api';
import type { AdminBriefing } from '../../types/transit';

export function AdminDashboard() {
  const [stats, setStats] = useState<{
    storage: { mode: string; detail: string };
    totals: {
      users: number;
      passengers: number;
      drivers: number;
      admins: number;
      routes: number;
      stops: number;
      buses: number;
      inServiceBuses: number;
      delayedOrBreakdownBuses: number;
      totalReports: number;
      flaggedSuspiciousReports: number;
      verifiedReports: number;
    };
    crowdDistribution: { low: number; moderate: number; high: number; very_high: number };
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [briefing, setBriefing] = useState<AdminBriefing | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [briefingError, setBriefingError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAdminStats();
      setStats(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load administrator statistics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleGenerateBriefing = async () => {
    setBriefingLoading(true);
    setBriefingError(null);
    try {
      const res = await api.getAdminBriefing();
      setBriefing(res.briefing);
    } catch (err) {
      setBriefingError(err instanceof Error ? err.message : 'Unable to generate AI briefing.');
    } finally {
      setBriefingLoading(false);
    }
  };

  const chartData = stats
    ? [
        { band: 'Low (<38%)', buses: stats.crowdDistribution.low },
        { band: 'Moderate', buses: stats.crowdDistribution.moderate },
        { band: 'High', buses: stats.crowdDistribution.high },
        { band: 'Very High', buses: stats.crowdDistribution.very_high },
      ]
    : [];

  return (
    <DashboardShell
      title="Administrator Dashboard"
      subtitle="Fleet oversight, crowd distribution, report moderation, and operations intelligence"
      action={
        <Link
          to="/admin/reports"
          className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          Review Reports
        </Link>
      }
    >
      {error && <ErrorBanner message={error} onRetry={loadStats} />}

      {loading || !stats ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <>
          {/* KPI Grid */}
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Tracked Fleet</p>
              <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {stats.totals.buses} Buses
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {stats.totals.inServiceBuses} nominal · {stats.totals.delayedOrBreakdownBuses}{' '}
                delayed/halted
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Corridor Network</p>
              <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {stats.totals.routes} Routes
              </p>
              <p className="mt-1 text-xs text-slate-500">{stats.totals.stops} mapped stops</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Suspicious Reports</p>
              <p className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                {stats.totals.flaggedSuspiciousReports} Flagged
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Out of {stats.totals.totalReports} total reports
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Registered Accounts</p>
              <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {stats.totals.users} Users
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {stats.totals.passengers} {stats.totals.passengers === 1 ? 'commuter' : 'commuters'}{' '}
                · {stats.totals.drivers} {stats.totals.drivers === 1 ? 'driver' : 'drivers'}
              </p>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Crowd Distribution Chart */}
            <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Fleet Crowd Distribution
                  </h2>
                  <p className="text-xs text-slate-500">
                    Number of demonstration vehicles by estimated occupancy band
                  </p>
                </div>
                <Link
                  to="/admin/analytics"
                  className="text-xs font-semibold text-teal-700 hover:underline"
                >
                  Full Demand Analytics
                </Link>
              </div>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="band" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <Bar
                      dataKey="buses"
                      name="Buses"
                      fill="#0f766e"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Gemini AI Operations Briefing */}
            <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-teal-700" aria-hidden="true" />
                  <h2 className="font-display text-base font-bold text-slate-900">
                    AI Operations Briefing
                  </h2>
                </div>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Generate a server-side Gemini synthesis of delayed corridors, peak crowding, and
                  flagged passenger reports.
                </p>

                <button
                  type="button"
                  disabled={briefingLoading}
                  onClick={handleGenerateBriefing}
                  className="mt-4 w-full rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 transition-colors disabled:opacity-60"
                >
                  {briefingLoading
                    ? 'Generating Operations Briefing...'
                    : 'Generate AI Dispatch Briefing'}
                </button>

                {briefingError && (
                  <div className="mt-4">
                    <ErrorBanner message={briefingError} />
                  </div>
                )}

                {briefing && (
                  <div className="mt-5 space-y-3 border-t border-slate-200 pt-4 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">Executive Summary</p>
                      <p className="mt-1 text-slate-700 leading-relaxed">
                        {briefing.executiveSummary}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-teal-800">Fleet Reallocation Actions</p>
                      <ul className="mt-1 space-y-1 list-disc list-inside text-slate-700">
                        {briefing.fleetReallocationActions.map((act, idx) => (
                          <li key={idx}>{act}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">Report Integrity Notes</p>
                      <p className="mt-1 text-slate-600">{briefing.reportIntegrityNotes}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-5 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span className="font-semibold text-slate-700">Persistence Layer:</span>{' '}
                {stats.storage.detail}
              </div>
            </section>
          </div>
        </>
      )}
    </DashboardShell>
  );
}
