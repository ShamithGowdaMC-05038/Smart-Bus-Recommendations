import type { BusStatus, CrowdLevel } from '../../types/transit';

const CROWD_STYLES: Record<CrowdLevel, { text: string; bar: string; label: string }> = {
  low: {
    text: 'text-emerald-700',
    bar: 'bg-emerald-600',
    label: 'Low Crowd',
  },
  moderate: {
    text: 'text-teal-700',
    bar: 'bg-teal-600',
    label: 'Moderate Crowd',
  },
  high: {
    text: 'text-amber-700',
    bar: 'bg-amber-600',
    label: 'High Crowd',
  },
  very_high: {
    text: 'text-rose-700',
    bar: 'bg-rose-600',
    label: 'Very High Crowd',
  },
};

export function CrowdMeter({
  level,
  occupancyPct,
  compact = false,
}: {
  level: CrowdLevel;
  occupancyPct: number;
  compact?: boolean;
}) {
  const style = CROWD_STYLES[level] ?? CROWD_STYLES.moderate;
  const clamped = Math.max(0, Math.min(100, occupancyPct));

  return (
    <div className={compact ? 'min-w-[148px]' : 'w-full'}>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className={`font-semibold whitespace-nowrap ${style.text}`}>{style.label}</span>
        <span className="font-mono tabular-nums font-medium text-slate-700">{clamped}%</span>
      </div>
      <div
        className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${style.label} at ${clamped}%`}
      >
        <div
          className={`h-full rounded-full transition-all duration-200 ${style.bar}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

export function BusStatusText({ status, delayMinutes }: { status: BusStatus; delayMinutes: number }) {
  if (status === 'in_service') {
    return <span className="text-xs font-medium text-emerald-700">On Schedule</span>;
  }
  if (status === 'delayed') {
    return (
      <span className="text-xs font-medium text-amber-700 tabular-nums">
        Delayed +{delayMinutes} min
      </span>
    );
  }
  if (status === 'breakdown') {
    return <span className="text-xs font-semibold text-rose-700">Breakdown Reported</span>;
  }
  return <span className="text-xs font-medium text-slate-500">At Depot</span>;
}

export function formatRelativeMinutes(iso: string): string {
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
