import { Info } from 'lucide-react';

export function DemoDataNotice({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-100/80 text-slate-700 ${
        compact ? 'px-3 py-2 text-xs' : 'px-4 py-3 text-xs sm:text-sm'
      }`}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
      <p className="leading-relaxed">
        <span className="font-semibold text-slate-900">Demonstration Dataset:</span> Bus locations,
        arrival estimates, crowd reliability scores, and privacy-preserving edge door counts are
        simulated BMTC-style sample data for Bengaluru. NammaBus does not connect to official live
        BMTC GPS feeds or camera networks.
      </p>
    </div>
  );
}
