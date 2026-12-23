import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

/**
 * Compact action/deadline queue matching the "Billing & invoice" table
 * at the bottom-center of the reference video.
 */
export default function ComplianceQueueWidget({ deadlines = [] }) {
  const rows = deadlines.slice(0, 4);

  function getUrgencyBadge(urgency) {
    const u = (urgency || '').toLowerCase();
    if (u.includes('immediate')) {
      return {
        label: 'Immediate',
        cls: 'bg-amber-50 text-amber-800 border-amber-200',
        dot: 'bg-amber-400',
      };
    }
    if (u.includes('statutory')) {
      return {
        label: 'Statutory',
        cls: 'bg-rose-50 text-rose-700 border-rose-200',
        dot: 'bg-rose-400',
      };
    }
    return {
      label: 'Tracked',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dot: 'bg-emerald-400',
    };
  }

  return (
    <div className="bg-[#13141C] border border-[#232533] rounded-2xl p-5 sm:p-6 flex flex-col justify-between min-h-[218px]">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold text-[#F3F4F6] tracking-tight">
          Deadlines &amp; Obligations
        </h2>
        <Link
          to="/app/deadlines"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C8BDF5] hover:underline"
        >
          <span>View all</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>

      {/* Compact rows matching Billing & invoice table */}
      {rows.length === 0 ? (
        <div className="py-8 text-center text-xs text-[#94A3B8]">
          No active statutory deadlines tracked yet.
        </div>
      ) : (
        <div className="divide-y divide-[#1E202B] flex-1 flex flex-col justify-center">
          {rows.map((dl, idx) => {
            const badge = getUrgencyBadge(dl.urgency);
            return (
              <Link
                key={`${dl.id}-${idx}`}
                to={`/app/circulars/${dl.id}`}
                className="py-2.5 grid grid-cols-12 items-center gap-2 hover:bg-[#181924]/70 -mx-2 px-2 rounded-lg transition-colors group"
              >
                <span className="col-span-3 text-[11px] text-[#94A3B8] truncate font-mono">
                  {dl.ref ? dl.ref.split('/').slice(-2).join('/') : `#${dl.id}`}
                </span>
                <span className="col-span-2 text-xs font-bold text-[#F3F4F6] tabular-nums">
                  {dl.action_count || 1} act
                </span>
                <span className="col-span-4 text-[11px] text-[#CBD5E1] group-hover:text-[#F3F4F6] truncate transition-colors">
                  {dl.title}
                </span>
                <div className="col-span-3 flex justify-end">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badge.cls}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                    <span>{badge.label}</span>
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
