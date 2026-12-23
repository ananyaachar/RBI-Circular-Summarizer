import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AnimatedNumber from './AnimatedNumber';
import { useTheme } from '../../context/ThemeContext';

const TIMEFRAMES = [
  { key: '1M', label: '1M', days: 30 },
  { key: '3M', label: '3M', days: 90 },
  { key: '6M', label: '6M', days: 180 },
  { key: 'ALL', label: 'ALL', days: 9999 },
];

/**
 * Parse RBI date strings like "30 Nov 2026, 17:55" or ISO strings safely.
 */
function parseCircularDate(raw) {
  if (!raw) return null;
  const cleaned = String(raw).split(',')[0].trim();
  const d = new Date(cleaned);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Interactive SVG area sparkline matching the "Apple Inc. AAPL" chart widget
 * in the reference video, driven by live circular/directive volumes.
 */
export default function VelocityChartWidget({ circulars = [], mustActions = 0 }) {
  const { isLight } = useTheme();
  const [range, setRange] = useState('3M');
  const [hoverIdx, setHoverIdx] = useState(null);

  const series = useMemo(() => {
    const dated = circulars
      .map((c) => ({
        date: parseCircularDate(c.date || c.raw_date),
        actions: Number(c.actions_count) || 1,
        must: Number(c.must_count) || 0,
      }))
      .filter((d) => d.date !== null)
      .sort((a, b) => a.date - b.date);

    if (dated.length === 0) {
      return [
        { label: 'W1', value: 4, circulars: 2 },
        { label: 'W2', value: 7, circulars: 3 },
        { label: 'W3', value: 5, circulars: 2 },
        { label: 'W4', value: 10, circulars: 4 },
      ];
    }

    const latestTime = dated[dated.length - 1].date.getTime();
    const tf = TIMEFRAMES.find((t) => t.key === range) || TIMEFRAMES[1];
    const cutoff = latestTime - tf.days * 24 * 60 * 60 * 1000;
    const filtered = tf.key === 'ALL' ? dated : dated.filter((d) => d.date.getTime() >= cutoff);
    const source = filtered.length >= 3 ? filtered : dated;

    // Group into ~10-12 clean chronological buckets so the wave curve looks smooth
    const bucketCount = Math.min(12, Math.max(5, source.length));
    const minT = source[0].date.getTime();
    const maxT = Math.max(minT + 1, source[source.length - 1].date.getTime());
    const step = (maxT - minT) / bucketCount;

    const buckets = Array.from({ length: bucketCount }, (_, i) => {
      const bStart = minT + i * step;
      const bDate = new Date(bStart);
      return {
        label: bDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        value: 0,
        circulars: 0,
      };
    });

    for (const item of source) {
      const idx = Math.min(
        bucketCount - 1,
        Math.floor((item.date.getTime() - minT) / step)
      );
      buckets[idx].value += item.actions;
      buckets[idx].circulars += 1;
    }

    return buckets;
  }, [circulars, range]);

  // SVG coordinates
  const W = 360;
  const H = 108;
  const padX = 6;
  const padY = 12;

  const maxVal = Math.max(1, ...series.map((s) => s.value));
  const points = series.map((pt, i) => {
    const x = padX + (i / Math.max(1, series.length - 1)) * (W - padX * 2);
    const y = H - padY - (pt.value / maxVal) * (H - padY * 2);
    return { ...pt, x, y };
  });

  // Build smooth SVG polyline/cubic path
  const linePath = points
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = points[i - 1];
      const cx = (prev.x + p.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
    })
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x} ${H} L ${points[0].x} ${H} Z`;

  const accent = isLight ? '#5B45C4' : '#C8BDF5';
  const activePoint = hoverIdx !== null ? points[hoverIdx] : null;
  const totalInRange = series.reduce((a, b) => a + b.circulars, 0);

  function handleMouseMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    let nearest = 0;
    let bestDist = Infinity;
    points.forEach((p, idx) => {
      const dist = Math.abs(p.x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = idx;
      }
    });
    setHoverIdx(nearest);
  }

  return (
    <div className="bg-[#13141C] border border-[#232533] rounded-2xl p-5 sm:p-6 flex flex-col justify-between min-h-[256px]">
      {/* Header + Timeframe tabs */}
      <div className="flex items-start justify-between gap-3">
        <div className="text-left">
          <h2 className="text-base font-bold text-[#F3F4F6] tracking-tight">
            Regulatory Velocity
          </h2>
          <div className="text-[11px] font-mono text-[#94A3B8] mt-0.5">
            RBI.DIRECTIVES
          </div>
        </div>

        <div className="flex items-center gap-1 bg-[#0B0C0E] border border-[#232533] rounded-lg p-0.5">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.key}
              type="button"
              onClick={() => setRange(tf.key)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-all cursor-pointer ${
                range === tf.key
                  ? 'bg-[#C8BDF5] text-[#0B0C0E]'
                  : 'text-[#94A3B8] hover:text-[#F3F4F6]'
              }`}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive SVG Area Chart */}
      <div
        className="relative my-3 h-[112px] w-full cursor-crosshair"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="velocityAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accent} stopOpacity="0.45" />
              <stop offset="100%" stopColor={accent} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal faint grid lines */}
          {[0.25, 0.55, 0.85].map((r) => (
            <line
              key={r}
              x1="0"
              x2={W}
              y1={H * r}
              y2={H * r}
              stroke={isLight ? 'rgba(24,24,32,0.06)' : 'rgba(255,255,255,0.05)'}
              strokeDasharray="3 3"
            />
          ))}

          {/* Filled Gradient Area */}
          <path d={areaPath} fill="url(#velocityAreaGrad)" />

          {/* Smooth Line */}
          <path
            d={linePath}
            fill="none"
            stroke={accent}
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* Hover crosshair & glowing dot */}
          {activePoint && (
            <>
              <line
                x1={activePoint.x}
                x2={activePoint.x}
                y1="0"
                y2={H}
                stroke={accent}
                strokeOpacity="0.45"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="5"
                fill={accent}
                stroke={isLight ? '#FFFFFF' : '#0B0C0E'}
                strokeWidth="2"
              />
            </>
          )}
        </svg>

        {/* Floating crosshair tooltip pill */}
        {activePoint && (
          <div
            style={{
              left: `${Math.min(82, Math.max(18, (activePoint.x / W) * 100))}%`,
              top: `${Math.max(0, (activePoint.y / H) * 100 - 18)}%`,
              transform: 'translate(-50%, -100%)',
            }}
            className="absolute z-20 pointer-events-none px-2.5 py-1 rounded-full bg-[#181924] border border-[#C8BDF5]/40 shadow-lg text-[10px] font-semibold text-[#F3F4F6] whitespace-nowrap"
          >
            {activePoint.label} • <span className="text-[#C8BDF5]">{activePoint.value} actions</span> ({activePoint.circulars})
          </div>
        )}
      </div>

      {/* Bottom KPI + Quick Action Buttons matching reference video */}
      <div className="flex items-end justify-between gap-3 pt-1">
        <div className="text-left">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#F3F4F6] tracking-tight">
              <AnimatedNumber value={activePoint ? activePoint.value : totalInRange} duration={450} />
            </span>
            <span className="text-[11px] font-semibold text-emerald-400">
              +{mustActions} MUST
            </span>
          </div>
          <div className="text-[10px] text-[#94A3B8]">
            {activePoint ? `${activePoint.label} bucket` : `Circulars in ${range} window`}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/app/circulars"
            className="px-3.5 py-1.5 rounded-lg bg-[#C8BDF5] hover:bg-[#B8A8F0] text-[#0B0C0E] text-xs font-semibold transition-all active:scale-95 shadow-xs"
          >
            Explore
          </Link>
          <Link
            to="/app/comparison"
            className="px-3.5 py-1.5 rounded-lg bg-[#181924] hover:bg-[#232533] text-[#F3F4F6] border border-[#232533] text-xs font-semibold transition-all active:scale-95"
          >
            Compare
          </Link>
        </div>
      </div>
    </div>
  );
}
