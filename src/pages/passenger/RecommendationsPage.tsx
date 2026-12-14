import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { BusStatusText, CrowdMeter } from '../../components/ui/CrowdIndicator';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import type { CommutePreference, RecommendationItem, StopRecord } from '../../types/transit';

export function RecommendationsPage() {
  const { user } = useAuth();
  const [stops, setStops] = useState<StopRecord[]>([]);
  const [originStopId, setOriginStopId] = useState('');
  const [destinationStopId, setDestinationStopId] = useState('');
  const [preference, setPreference] = useState<CommutePreference>(
    user?.commutePreference ?? 'less_crowded'
  );
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getStops()
      .then((res) => setStops(res.stops))
      .catch(() => {});
  }, []);

  const fetchRecommendations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getRecommendations({
        originStopId: originStopId || undefined,
        destinationStopId: destinationStopId || undefined,
        preference,
      });
      setRecommendations(res.recommendations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compute smart bus recommendations.');
    } finally {
      setLoading(false);
    }
  }, [originStopId, destinationStopId, preference]);

  useEffect(() => {
    fetchRecommendations();
  }, [fetchRecommendations]);

  return (
    <DashboardShell
      title="Smart Bus Recommendations"
      subtitle="Compare arrival times, crowd comfort, and reliability to pick less crowded alternatives"
    >
      {/* Journey Selector */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label htmlFor="rec-origin" className="block text-xs font-semibold text-slate-700">
              Boarding Stop (Optional)
            </label>
            <select
              id="rec-origin"
              value={originStopId}
              onChange={(e) => setOriginStopId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              <option value="">Any Bengaluru Stop</option>
              {stops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="rec-dest" className="block text-xs font-semibold text-slate-700">
              Destination Stop (Optional)
            </label>
            <select
              id="rec-dest"
              value={destinationStopId}
              onChange={(e) => setDestinationStopId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              <option value="">Any Destination</option>
              {stops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <span className="block text-xs font-semibold text-slate-700">Commute Priority</span>
            <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'less_crowded', label: 'Comfort' },
                  { id: 'balanced', label: 'Balanced' },
                  { id: 'fastest', label: 'Fastest' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreference(opt.id)}
                  className={`rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    preference === opt.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {error && <ErrorBanner message={error} onRetry={fetchRecommendations} />}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : recommendations.length === 0 ? (
        <EmptyState
          title="No direct demonstration buses serve this exact stop pair"
          description="Try selecting stops along the same corridor (for example, Hebbal → Silk Board on 500-D, or Majestic → Whitefield ITPL on 335-E) or clear one stop filter."
          action={
            <button
              type="button"
              onClick={() => {
                setOriginStopId('');
                setDestinationStopId('');
              }}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Show All Corridor Recommendations
            </button>
          }
        />
      ) : (
        <section className="space-y-4">
          {recommendations.map((rec, index) => (
            <article
              key={rec.bus.id}
              className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="font-mono font-bold text-slate-900">
                    Rank #{index + 1}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-bold text-teal-700">
                    Route {rec.bus.routeNumber}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-600">
                    {rec.bus.fleetCode} ({rec.bus.busType})
                  </span>
                  <span aria-hidden="true">·</span>
                  <BusStatusText
                    status={rec.bus.status}
                    delayMinutes={rec.bus.delayMinutes}
                  />
                </div>

                <h2 className="font-display text-base font-bold text-slate-900">
                  {rec.originStopName} → {rec.destinationStopName}
                </h2>

                <p className="text-sm text-slate-600">{rec.reason}</p>

                {rec.isLessCrowdedAlternative && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Recommended Less Crowded Alternative</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-start sm:items-center gap-5 shrink-0 border-t lg:border-t-0 pt-4 lg:pt-0 border-slate-100">
                <div className="grid grid-cols-3 gap-4 text-xs">
                  <div>
                    <p className="text-slate-500">Arrival</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {rec.estimatedArrivalMin} min
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Trip Est.</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {rec.estimatedTravelMin} min
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Match</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-teal-700 tabular-nums">
                      {rec.suitabilityScore}/100
                    </p>
                  </div>
                </div>

                <div className="w-40">
                  <CrowdMeter
                    level={rec.bus.crowd.level}
                    occupancyPct={rec.bus.crowd.occupancyPct}
                  />
                </div>

                <Link
                  to={`/passenger/routes/${rec.bus.routeId}`}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  View Route
                </Link>
              </div>
            </article>
          ))}
        </section>
      )}
    </DashboardShell>
  );
}
