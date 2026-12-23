import React, { useEffect, useState } from 'react';
import AnimatedNumber from './AnimatedNumber';
import { useTheme } from '../../context/ThemeContext';

/**
 * Animated segmented SVG donut chart matching the top-center ring widget
 * in the reference video. Animates arc draw-in on mount and supports segment hover tooltips.
 */
export default function DirectiveRingWidget({ stats, docTypeCounts = {}, totalActionsCount = 0 }) {
  const { isLight } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 120);
    return () => clearTimeout(t);
  }, []);

  const must = stats?.must_actions || 0;
  const should = stats?.should_actions || 0;
  const may = stats?.may_actions ?? 0;
  const other =
    stats?.other_actions !== undefined
      ? stats.other_actions
      : Math.max(0, totalActionsCount - must - should - may);

  const rawSegments = [
    {
      label: 'MUST Directives',
      value: must,
      color: isLight ? '#5B45C4' : '#C8BDF5',
    },
    {
      label: 'Other / Stated',
      value: other,
      color: isLight ? '#7A748A' : '#645D85',
    },
    {
      label: 'MAY / Advised',
      value: may,
      color: isLight ? '#8878D8' : '#9488C8',
    },
    {
      label: 'SHOULD Directives',
      value: should,
      color: isLight ? '#B8ADEB' : '#E4DFF7',
    },
  ].filter((s) => s.value > 0);

  const segments =
    rawSegments.length > 0
      ? rawSegments
      : [{ label: 'Total Actions', value: 1, color: isLight ? '#5B45C4' : '#C8BDF5' }];

  const totalSum = segments.reduce((acc, s) => acc + s.value, 0);

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  // Reserve 18px per segment slot (12px rounded end-cap overhang + 6px clean gap)
  const gapPx = segments.length > 1 ? 18 : 0;
  const minSlot = segments.length > 1 ? 22 : circumference;

  // Allocate exact non-overlapping circumference slots so small arcs never collide
  const rawSlots = segments.map((s) => (s.value / totalSum) * circumference);
  const clampedFlags = rawSlots.map((slot) => slot < minSlot);
  const reservedTotal = clampedFlags.reduce(
    (sum, clamped, idx) => sum + (clamped ? minSlot : 0),
    0
  );
  const unClampedSum = rawSlots.reduce(
    (sum, slot, idx) => sum + (clampedFlags[idx] ? 0 : slot),
    0
  );
  const availableForLarge = Math.max(0, circumference - reservedTotal);

  const slotLengths = rawSlots.map((slot, idx) =>
    clampedFlags[idx]
      ? minSlot
      : unClampedSum > 0
      ? (slot / unClampedSum) * availableForLarge
      : circumference / segments.length
  );

  // Precompute cumulative dash offsets with clean centered spacing
  let cursor = 0;
  const arcs = segments.map((seg, idx) => {
    const slotLen = slotLengths[idx];
    const arcLen = Math.max(4, slotLen - gapPx);
    const startOffset = cursor + gapPx / 2;
    cursor += slotLen;

    // Midpoint angle for floating tooltip position
    const midAngleDeg = ((startOffset + arcLen / 2) / circumference) * 360 - 90;
    const midRad = (midAngleDeg * Math.PI) / 180;
    const tipX = 90 + Math.cos(midRad) * 68;
    const tipY = 90 + Math.sin(midRad) * 68;

    return {
      ...seg,
      idx,
      arcLen,
      dashOffset: -startOffset,
      tipX,
      tipY,
    };
  });

  const activeSeg = hoveredIdx !== null ? arcs[hoveredIdx] : null;
  const monthLabel = new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

  return (
    <div className="bg-[#13141C] border border-[#232533] rounded-2xl p-5 sm:p-6 flex flex-col items-center justify-between min-h-[268px] relative">
      {/* Top month / subtitle header */}
      <div className="text-xs font-medium text-[#94A3B8] tracking-wide">
        {monthLabel} • Action Breakdown
      </div>

      {/* Donut SVG */}
      <div className="relative w-[180px] h-[180px] flex items-center justify-center my-1">
        <svg
          viewBox="0 0 180 180"
          className="w-full h-full -rotate-90 overflow-visible"
        >
          {/* Subtle track ring */}
          <circle
            cx="90"
            cy="90"
            r={radius}
            fill="none"
            stroke={isLight ? 'rgba(24,24,32,0.07)' : 'rgba(255,255,255,0.06)'}
            strokeWidth="12"
          />

          {arcs.map((arc) => {
            const isHovered = hoveredIdx === arc.idx;
            const dimmed = hoveredIdx !== null && !isHovered;

            return (
              <circle
                key={arc.label}
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke={arc.color}
                strokeWidth={isHovered ? 15 : 12}
                strokeLinecap="round"
                strokeDasharray={
                  mounted ? `${arc.arcLen} ${circumference}` : `0 ${circumference}`
                }
                strokeDashoffset={arc.dashOffset}
                style={{
                  opacity: dimmed ? 0.32 : 1,
                  transition: `stroke-dasharray 1100ms cubic-bezier(0.22, 1, 0.36, 1) ${
                    arc.idx * 90
                  }ms, stroke-width 180ms ease, opacity 200ms ease`,
                  filter: isHovered ? `drop-shadow(0 0 8px ${arc.color})` : 'none',
                }}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(arc.idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            );
          })}
        </svg>

        {/* Center animated metric */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[11px] font-medium text-[#94A3B8]">
            {activeSeg ? activeSeg.label.split(' ')[0] : 'Total Actions'}
          </span>
          <span className="text-3xl font-bold text-[#F3F4F6] tracking-tight mt-0.5">
            {activeSeg ? (
              <AnimatedNumber value={activeSeg.value} duration={320} />
            ) : (
              <AnimatedNumber value={totalActionsCount} duration={1050} />
            )}
          </span>
        </div>

        {/* Floating Tooltip Pill matching video hover interaction */}
        {activeSeg && (
          <div
            style={{
              left: `${(activeSeg.tipX / 180) * 100}%`,
              top: `${(activeSeg.tipY / 180) * 100}%`,
              transform: 'translate(-50%, -125%)',
            }}
            className="absolute z-20 pointer-events-none whitespace-nowrap px-2.5 py-1 rounded-full bg-[#181924] border border-[#C8BDF5]/40 shadow-lg text-[10px] font-semibold text-[#F3F4F6]"
          >
            {activeSeg.label}: <span className="text-[#C8BDF5] font-bold">{activeSeg.value}</span>
          </div>
        )}
      </div>

      {/* Compact legend dots */}
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-[#94A3B8]">
        {arcs.slice(0, 4).map((arc) => (
          <button
            key={arc.label}
            type="button"
            onMouseEnter={() => setHoveredIdx(arc.idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            className="inline-flex items-center gap-1.5 hover:text-[#F3F4F6] transition-colors cursor-pointer"
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: arc.color }}
            />
            <span>{arc.label.replace(' Directives', '')}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
