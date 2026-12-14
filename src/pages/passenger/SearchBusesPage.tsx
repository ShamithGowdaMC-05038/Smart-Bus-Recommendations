import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { api } from '../../services/api';
import type { RouteSummary } from '../../types/transit';

export function SearchBusesPage() {
  const [query, setQuery] = useState('');
  const [corridorFilter, setCorridorFilter] = useState('all');
  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRoutes = useCallback(async (q?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getRoutes(q);
      setRoutes(res.routes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search routes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadRoutes(query);
    }, 180);
    return () => clearTimeout(timer);
  }, [query, loadRoutes]);

  const corridors = Array.from(new Set(routes.map((r) => r.corridor)));
  const visibleRoutes =
    corridorFilter === 'all' ? routes : routes.filter((r) => r.corridor === corridorFilter);

  return (
    <DashboardShell
      title="Search Buses & Routes"
      subtitle="Search by BMTC route number, stop name, or Bengaluru corridor"
    >
      {/* Search & Filter Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-8">
            <label htmlFor="route-search-input" className="block text-xs font-semibold text-slate-700">
              Search Route, Stop, or Destination
            </label>
            <div className="relative mt-1.5">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="route-search-input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Try 500-D, Silk Board, Whitefield, Electronic City, Airport..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="corridor-filter-select"
              className="block text-xs font-semibold text-slate-700"
            >
              Filter by Corridor
            </label>
            <select
              id="corridor-filter-select"
              value={corridorFilter}
              onChange={(e) => setCorridorFilter(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="all">All Corridors</option>
              {corridors.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {error && <ErrorBanner message={error} onRetry={() => loadRoutes(query)} />}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : visibleRoutes.length === 0 ? (
        <EmptyState
          title="No matching BMTC routes found"
          description="Try searching with another stop name such as Majestic, Marathahalli, Silk Board, or Hebbal."
          action={
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCorridorFilter('all');
              }}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Clear Search Filters
            </button>
          }
        />
      ) : (
        <section className="space-y-4">
          <p className="text-xs font-medium text-slate-500">
            Showing <span className="font-mono font-semibold text-slate-900">{visibleRoutes.length}</span>{' '}
            demonstration route(s)
          </p>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {visibleRoutes.map((route) => (
              <article
                key={route.id}
                className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-mono text-sm font-bold text-teal-700">
                        Route {route.routeNumber}
                      </p>
                      <h2 className="mt-1 font-display text-base font-bold text-slate-900">
                        {route.name}
                      </h2>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums shrink-0">
                      <p className="font-semibold text-slate-900">
                        ~{route.nextArrivalMin ?? route.frequencyMin} min ETA
                      </p>
                      <p className="text-slate-500">{route.activeBusCount ?? 0} active bus(es)</p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                    <span>{route.corridor}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{route.distanceKm} km</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Every {route.frequencyMin} min</span>
                    <span aria-hidden="true">·</span>
                    <span>{route.fareRangeInr}</span>
                  </div>

                  {route.stops && route.stops.length > 0 && (
                    <p className="mt-3 text-xs text-slate-500 leading-relaxed">
                      <span className="font-semibold text-slate-700">Stops:</span>{' '}
                      {route.stops.map((s) => s.name).join(' → ')}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <span className="text-xs text-slate-600">
                    Mean Occupancy:{' '}
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {route.avgCrowdPct ?? 0}%
                    </span>
                  </span>
                  <Link
                    to={`/passenger/routes/${route.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800"
                  >
                    Inspect Route Details
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </DashboardShell>
  );
}
