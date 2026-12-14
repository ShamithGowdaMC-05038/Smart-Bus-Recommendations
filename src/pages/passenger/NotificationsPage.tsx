import { useCallback, useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { formatRelativeMinutes } from '../../components/ui/CrowdIndicator';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/ui/EmptyState';
import { api } from '../../services/api';
import type { NotificationItem } from '../../types/transit';

export function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [category, setCategory] = useState<'all' | NotificationItem['category']>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getNotifications();
      setNotifications(res.notifications);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id: string) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark notification as read.');
    }
  };

  const visible =
    category === 'all' ? notifications : notifications.filter((n) => n.category === category);

  return (
    <DashboardShell
      title="Transport Notifications"
      subtitle="Real-time demonstration advisories for delays, crowd relief, and route disruptions"
    >
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: 'All Updates' },
            { id: 'delay', label: 'Delays' },
            { id: 'recommendation', label: 'Alternatives' },
            { id: 'disruption', label: 'Disruptions' },
            { id: 'system', label: 'System' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCategory(tab.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              category === tab.id
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadNotifications} />}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No advisories in this category"
          description="Service updates and crowd relief alerts will appear here automatically."
        />
      ) : (
        <div className="space-y-3">
          {visible.map((item) => (
            <article
              key={item.id}
              className={`rounded-xl border p-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between ${
                item.isRead
                  ? 'border-slate-200 bg-white/80'
                  : 'border-teal-200 bg-white shadow-sm'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                  <span className="font-semibold text-teal-700 capitalize">{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatRelativeMinutes(item.createdAt)}
                  </span>
                  {!item.isRead && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-900">Unread</span>
                    </>
                  )}
                </div>
                <h2 className="font-display text-sm sm:text-base font-bold text-slate-900">
                  {item.title}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">{item.message}</p>
              </div>

              {!item.isRead && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(item.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0 whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Mark Read
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
