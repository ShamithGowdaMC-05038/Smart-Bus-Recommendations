import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { formatRelativeMinutes } from '../../components/ui/CrowdIndicator';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { api } from '../../services/api';
import type { ReportRecord, ReportStatus } from '../../types/transit';

export function ReportManagementPage() {
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getReports();
      setReports(res.reports);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load passenger reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleModerate = async (id: string, nextStatus: ReportStatus) => {
    setUpdatingId(id);
    setError(null);
    try {
      const res = await api.updateReportStatus(
        id,
        nextStatus,
        nextStatus === 'flagged_suspicious'
          ? 'Flagged manually by administrator during consistency audit.'
          : undefined
      );
      setReports((prev) => prev.map((r) => (r.id === id ? { ...r, ...res.report } : r)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update report status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const visible =
    statusFilter === 'all' ? reports : reports.filter((r) => r.status === statusFilter);
  const suspiciousCount = reports.filter((r) => r.status === 'flagged_suspicious').length;

  return (
    <DashboardShell
      title="Passenger Report Moderation"
      subtitle="Verify corridor reports, audit flagged outliers, and maintain Crowd Reliability accuracy"
    >
      {error && <ErrorBanner message={error} onRetry={loadReports} />}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: `All Reports (${reports.length})` },
              { id: 'flagged_suspicious', label: `Suspicious (${suspiciousCount})` },
              { id: 'active', label: 'Pending Review' },
              { id: 'verified', label: 'Verified' },
              { id: 'resolved', label: 'Resolved' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No reports match this moderation filter"
          description="Incoming passenger observations and auto-flagged anomalies appear here."
        />
      ) : (
        <div className="space-y-3">
          {visible.map((rep) => (
            <article
              key={rep.id}
              className={`rounded-xl border p-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between ${
                rep.status === 'flagged_suspicious'
                  ? 'border-amber-300 bg-amber-50/40'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                  <span className="font-mono font-bold text-teal-700">
                    Route {rep.routeNumber} · {rep.busFleetCode}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-slate-900 capitalize">
                    {rep.reportType.replace(/_/g, ' ')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-500">By {rep.userName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {formatRelativeMinutes(rep.createdAt)}
                  </span>
                </div>

                <p className="text-sm text-slate-800">{rep.description}</p>

                {rep.suspiciousReason && (
                  <div className="flex items-start gap-2 pt-1 text-xs text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <span>
                      <span className="font-semibold">Consistency Flag:</span>{' '}
                      {rep.suspiciousReason}
                    </span>
                  </div>
                )}

                <p className="text-xs text-slate-500">
                  Current Status:{' '}
                  <span className="font-semibold text-slate-800 capitalize">
                    {rep.status.replace(/_/g, ' ')}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={updatingId === rep.id || rep.status === 'verified'}
                  onClick={() => handleModerate(rep.id, 'verified')}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40 whitespace-nowrap"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verify
                </button>
                <button
                  type="button"
                  disabled={updatingId === rep.id || rep.status === 'flagged_suspicious'}
                  onClick={() => handleModerate(rep.id, 'flagged_suspicious')}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-40 whitespace-nowrap"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Flag Suspicious
                </button>
                <button
                  type="button"
                  disabled={updatingId === rep.id || rep.status === 'resolved'}
                  onClick={() => handleModerate(rep.id, 'resolved')}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
                >
                  Resolve
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
