import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, ShieldCheck, CalendarClock, Send } from 'lucide-react';
import AnimatedNumber from './AnimatedNumber';
import { useAuth } from '../../context/AuthContext';

/**
 * Summary metric + 2x2 interactive entity/coverage tiles matching the "Home / Main Account"
 * widget in the reference video.
 */
export default function CorpusScopeWidget({ stats, circulars = [], deadlines = [] }) {
  const { isAdmin } = useAuth() || {};
  const totalSynced = stats?.total_posted_bridge ?? stats?.total_summaries ?? circulars.length;

  const commercialCount = circulars.filter((c) =>
    JSON.stringify(c.banks || c.applies_to || '').toLowerCase().includes('commercial')
  ).length;

  const sfbCoopCount = circulars.filter((c) => {
    const s = JSON.stringify(c.banks || c.applies_to || '').toLowerCase();
    return s.includes('small finance') || s.includes('co-operative') || s.includes('nbfc') || s.includes('payments');
  }).length;

  const tiles = [
    {
      label: 'Commercial',
      value: commercialCount || circulars.length,
      icon: Building2,
      to: '/app/comparison',
      accent: 'text-[#C8BDF5]',
    },
    {
      label: 'SFB / NBFC',
      value: sfbCoopCount,
      icon: ShieldCheck,
      to: '/app/circulars',
      accent: 'text-emerald-400',
    },
    {
      label: 'Deadlines',
      value: deadlines.length,
      icon: CalendarClock,
      to: '/app/deadlines',
      accent: 'text-amber-400',
    },
    {
      label: 'Bridge Sync',
      value: totalSynced,
      icon: Send,
      to: isAdmin ? '/app/monitoring' : '/app/circulars',
      accent: 'text-blue-400',
    },
  ];

  return (
    <div className="bg-[#13141C] border border-[#232533] rounded-2xl p-5 sm:p-6 flex flex-col justify-between min-h-[256px]">
      {/* Headline Metric */}
      <div className="text-left">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#F3F4F6] tracking-tight">Corpus</h2>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#C8BDF5]/15 text-[#C8BDF5] border border-[#C8BDF5]/30">
            {stats?.banks_tracked?.length || 6} Entities
          </span>
        </div>
        <div className="text-[11px] text-[#94A3B8] mt-1">
          Raw Circulars Collected
        </div>
        <div className="text-3xl font-bold text-[#F3F4F6] tracking-tight mt-1">
          {stats ? <AnimatedNumber value={stats.total_circulars} duration={850} /> : '--'}
          <span className="text-xs font-medium text-[#94A3B8] ml-1.5">
            in {stats ? stats.total_groups : circulars.length || '--'} unique groups
          </span>
        </div>
      </div>

      {/* 2x2 Quick Tiles Grid matching reference */}
      <div className="grid grid-cols-2 gap-2.5 mt-4">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <Link
              key={t.label}
              to={t.to}
              className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#0B0C0E] border border-[#232533] hover:border-[#C8BDF5]/45 transition-all group"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className={`w-6 h-6 rounded-lg bg-[#181924] border border-[#232533] flex items-center justify-center shrink-0 ${t.accent}`}>
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span className="text-[11px] font-medium text-[#94A3B8] group-hover:text-[#F3F4F6] truncate transition-colors">
                  {t.label}
                </span>
              </div>
              <span className="text-xs font-bold text-[#F3F4F6] tabular-nums shrink-0">
                <AnimatedNumber value={t.value} duration={700} />
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
