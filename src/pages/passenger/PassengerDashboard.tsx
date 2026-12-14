import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Navigation, Search, Send, Sparkles } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { BusStatusText, CrowdMeter } from '../../components/ui/CrowdIndicator';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import type { CommuteAdvice, EnrichedBus, NotificationItem, RouteSummary } from '../../types/transit';

export function PassengerDashboard() {
  const { user } = useAuth();
  const [buses, setBuses] = useState<EnrichedBus[]>([]);
  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Gemini AI Commute Advisor state
  const [question, setQuestion] = useState(
    'Which bus from Marathahalli to Silk Board is less crowded right now?'
  );
  const [advice, setAdvice] = useState<CommuteAdvice | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [busRes, routeRes, notifRes] = await Promise.all([
        api.getBuses(),
        api.getRoutes(),
        api.getNotifications(),
      ]);
      setBuses(busRes.buses);
      setRoutes(routeRes.routes);
      setNotifications(notifRes.notifications);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load passenger dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAskAdvisor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await api.askCommuteAdvisor(question.trim());
      setAdvice(res.advice);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to fetch AI commute advice.');
    } finally {
      setAiLoading(false);
    }
  };

  const lowCrowdCount = buses.filter((b) => b.crowd.level === 'low').length;
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const avgReliability =
    buses.length > 0
      ? Math.round(buses.reduce((acc, b) => acc + b.crowd.reliabilityScore, 0) / buses.length)
      : 0;

  return (
    <DashboardShell
      title="Passenger Dashboard"
      subtitle={`Welcome back, ${user?.name ?? 'Commuter'} · Bengaluru Corridor Overview`}
      action={
        <Link
          to="/passenger/report"
          className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
        >
          Submit Report
        </Link>
      }
    >
      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <>
          {/* KPI Strip */}
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Tracked Demo Buses</p>
              <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {buses.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">Across {routes.length} active routes</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Low-Crowd Buses</p>
              <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                {lowCrowdCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">Under 38% estimated load</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Avg Crowd Reliability</p>
              <p className="mt-2 font-mono text-2xl font-bold text-teal-700 tabular-nums">
                {avgReliability}%
              </p>
              <p className="mt-1 text-xs text-slate-500">Freshness + report consistency</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Unread Advisories</p>
              <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {unreadCount}
              </p>
              <Link
                to="/passenger/notifications"
                className="mt-1 inline-block text-xs font-medium text-teal-700 hover:underline"
              >
                View notifications
              </Link>
            </div>
          </section>

          {/* Main 2-column grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Active Buses Table */}
            <section className="lg:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Active Corridor Fleet
                  </h2>
                  <p className="text-xs text-slate-500">
                    Simulated live arrival times and blended occupancy estimates
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <Link
                    to="/passenger/search"
                    className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900"
                  >
                    <Search className="h-3.5 w-3.5" />
                    Search Routes
                  </Link>
                  <Link
                    to="/passenger/live-tracking"
                    className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-800"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Open Map
                  </Link>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-5 py-3">Route & Bus</th>
                      <th className="px-5 py-3">Next Stop</th>
                      <th className="px-5 py-3 text-right">ETA</th>
                      <th className="px-5 py-3">Crowd Level</th>
                      <th className="px-5 py-3 text-right">Reliability</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {buses.slice(0, 6).map((bus) => (
                      <tr key={bus.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-5 py-3.5">
                          <Link
                            to={`/passenger/routes/${bus.routeId}`}
                            className="font-mono text-xs font-bold text-teal-700 hover:underline"
                          >
                            {bus.routeNumber}
                          </Link>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {bus.fleetCode} · {bus.busType}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="text-xs font-medium text-slate-900">{bus.nextStopName}</div>
                          <div className="mt-0.5">
                            <BusStatusText status={bus.status} delayMinutes={bus.delayMinutes} />
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {bus.etaNextStopMin} min
                        </td>
                        <td className="px-5 py-3.5">
                          <CrowdMeter
                            level={bus.crowd.level}
                            occupancyPct={bus.crowd.occupancyPct}
                            compact
                          />
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {bus.crowd.reliabilityScore}%
                          <span className="block text-[11px] font-sans text-slate-500">
                            {bus.crowd.reliabilityLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Right Column: Gemini AI Commute Advisor */}
            <section className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-teal-700" aria-hidden="true" />
                  <h2 className="font-display text-base font-bold text-slate-900">
                    AI Commute Advisor
                  </h2>
                </div>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Ask about Bengaluru corridor crowding, delays, or less crowded alternatives based
                  on current demonstration telemetry.
                </p>

                <form onSubmit={handleAskAdvisor} className="mt-4 space-y-3">
                  <label htmlFor="ai-commute-input" className="sr-only">
                    Commute question
                  </label>
                  <textarea
                    id="ai-commute-input"
                    rows={3}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Ask about route 500-D, Electronic City, or Whitefield buses..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                  <button
                    type="submit"
                    disabled={aiLoading}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    {aiLoading ? 'Analyzing Corridor Data...' : 'Get AI Commute Advice'}
                  </button>
                </form>

                {aiError && (
                  <div className="mt-4">
                    <ErrorBanner message={aiError} />
                  </div>
                )}

                {advice && (
                  <div className="mt-5 space-y-3 border-t border-slate-200 pt-4 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">Summary</p>
                      <p className="mt-1 text-slate-700 leading-relaxed">{advice.summary}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-teal-800">Recommended Action</p>
                      <p className="mt-1 text-slate-700 leading-relaxed">
                        {advice.recommendedAction}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">Alternative Option</p>
                      <p className="mt-1 text-slate-700 leading-relaxed">{advice.alternativeTip}</p>
                    </div>
                    <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                      {advice.confidenceNote}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4">
                <Link
                  to="/passenger/recommendations"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800"
                >
                  Open Smart Bus Recommendation Engine
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </section>
          </div>

          {/* Quick Route Directory */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-bold text-slate-900">
                High-Frequency Bengaluru Routes
              </h2>
              <Link
                to="/passenger/search"
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                Browse all routes
              </Link>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {routes.slice(0, 6).map((route) => (
                <Link
                  key={route.id}
                  to={`/passenger/routes/${route.id}`}
                  className="group rounded-lg border border-slate-200 bg-slate-50/50 p-4 hover:border-teal-300 hover:bg-white transition-colors"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-teal-700">
                      {route.routeNumber}
                    </span>
                    <span className="font-mono text-xs text-slate-600 tabular-nums">
                      Next ~{route.nextArrivalMin ?? route.frequencyMin} min
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900 group-hover:text-teal-800">
                    {route.name}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    {route.corridor} · {route.fareRangeInr}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
    </DashboardShell>
  );
}
