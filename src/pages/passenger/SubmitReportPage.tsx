import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { CrowdMeter, formatRelativeMinutes } from '../../components/ui/CrowdIndicator';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { api } from '../../services/api';
import type { EnrichedBus, ReportRecord, ReportType } from '../../types/transit';

const REPORT_OPTIONS: Array<{ value: ReportType; label: string; hint: string }> = [
  { value: 'low_crowd', label: 'Low Crowd', hint: 'Plenty of seats available' },
  { value: 'moderate_crowd', label: 'Moderate Crowd', hint: 'Most seats full, comfortable standing' },
  { value: 'high_crowd', label: 'High Crowd', hint: 'Standing room crowded' },
  { value: 'very_high_crowd', label: 'Very High Crowd', hint: 'Near capacity, boarding difficult' },
  { value: 'bus_delay', label: 'Bus Delay', hint: 'Stuck in traffic or running behind schedule' },
  { value: 'bus_breakdown', label: 'Bus Breakdown', hint: 'Vehicle stopped due to technical issue' },
  { value: 'route_disruption', label: 'Route Disruption', hint: 'Diversion, roadwork, or blocked stop' },
];

export function SubmitReportPage() {
  const [searchParams] = useSearchParams();
  const initialBusId = searchParams.get('busId') ?? '';

  const [buses, setBuses] = useState<EnrichedBus[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [selectedBusId, setSelectedBusId] = useState(initialBusId);
  const [reportType, setReportType] = useState<ReportType>('moderate_crowd');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submissionResult, setSubmissionResult] = useState<{
    flagged: boolean;
    updatedBus: EnrichedBus;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [busRes, repRes] = await Promise.all([api.getBuses(), api.getReports()]);
      setBuses(busRes.buses);
      setReports(repRes.reports);
      setSelectedBusId((prev) => prev || busRes.buses[0]?.id || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reporting console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBusId) {
      setError('Please select a bus.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setSubmissionResult(null);

    try {
      const res = await api.submitReport({
        busId: selectedBusId,
        reportType,
        description: description.trim(),
      });
      setSubmissionResult({
        flagged: res.flaggedSuspicious,
        updatedBus: res.updatedBus,
      });
      setDescription('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedBus = buses.find((b) => b.id === selectedBusId);

  return (
    <DashboardShell
      title="Submit Passenger Report"
      subtitle="Share live crowd conditions, delays, breakdowns, or corridor disruptions"
    >
      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {submissionResult && (
        <div
          role="status"
          className={`rounded-xl border p-4 text-sm ${
            submissionResult.flagged
              ? 'border-amber-200 bg-amber-50 text-amber-950'
              : 'border-emerald-200 bg-emerald-50 text-emerald-950'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {submissionResult.flagged ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            )}
            <div>
              <p className="font-semibold">
                {submissionResult.flagged
                  ? 'Report submitted and queued for Administrator consistency review'
                  : 'Report recorded and crowd intelligence updated'}
              </p>
              <p className="mt-1 text-xs leading-relaxed">
                {submissionResult.updatedBus.fleetCode} now estimates{' '}
                <span className="font-mono font-bold">
                  {submissionResult.updatedBus.crowd.occupancyPct}%
                </span>{' '}
                occupancy with{' '}
                <span className="font-mono font-bold">
                  {submissionResult.updatedBus.crowd.reliabilityScore}%
                </span>{' '}
                reliability confidence.
              </p>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Submission Form */}
          <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-bold text-slate-900">
              New Corridor Observation
            </h2>
            <form onSubmit={handleSubmit} className="mt-5 space-y-5">
              <div>
                <label htmlFor="report-bus" className="block text-xs font-semibold text-slate-700">
                  Select Demonstration Bus
                </label>
                <select
                  id="report-bus"
                  value={selectedBusId}
                  onChange={(e) => setSelectedBusId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  {buses.map((b) => (
                    <option key={b.id} value={b.id}>
                      Route {b.routeNumber} · {b.fleetCode} ({b.registrationNumber}) — Next:{' '}
                      {b.nextStopName}
                    </option>
                  ))}
                </select>
              </div>

              {selectedBus && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-slate-800">
                      Current Estimate for {selectedBus.fleetCode}
                    </span>
                    <span className="font-mono text-slate-500">
                      Reliability {selectedBus.crowd.reliabilityScore}%
                    </span>
                  </div>
                  <CrowdMeter
                    level={selectedBus.crowd.level}
                    occupancyPct={selectedBus.crowd.occupancyPct}
                  />
                </div>
              )}

              <div>
                <span className="block text-xs font-semibold text-slate-700">
                  Observation Category
                </span>
                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {REPORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setReportType(opt.value)}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        reportType === opt.value
                          ? 'border-teal-600 bg-teal-50/70 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-xs font-bold">{opt.label}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{opt.hint}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="report-description"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Additional Details (Optional)
                </label>
                <textarea
                  id="report-description"
                  rows={3}
                  maxLength={300}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g., Heavy boarding at Ecospace stop, or traffic bottleneck near Silk Board..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors disabled:opacity-60"
              >
                {submitting ? 'Submitting Report...' : 'Submit Passenger Report'}
              </button>
            </form>
          </section>

          {/* Recent Community Reports */}
          <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-bold text-slate-900">
              Recent Corridor Reports ({reports.length})
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Verified and active reports feed directly into the Crowd Reliability engine.
            </p>
            <ul className="mt-4 divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {reports.slice(0, 10).map((rep) => (
                <li key={rep.id} className="py-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-teal-700">
                      {rep.routeNumber} · {rep.busFleetCode}
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {formatRelativeMinutes(rep.createdAt)}
                    </span>
                  </div>
                  <p className="font-semibold text-slate-900 capitalize">
                    {rep.reportType.replace(/_/g, ' ')}
                  </p>
                  <p className="text-slate-600">{rep.description}</p>
                  <p className="text-[11px] text-slate-500">
                    Reported by {rep.userName} · Status:{' '}
                    <span
                      className={
                        rep.status === 'flagged_suspicious'
                          ? 'font-semibold text-amber-700'
                          : rep.status === 'verified'
                          ? 'font-semibold text-emerald-700'
                          : 'text-slate-700'
                      }
                    >
                      {rep.status.replace(/_/g, ' ')}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </DashboardShell>
  );
}
