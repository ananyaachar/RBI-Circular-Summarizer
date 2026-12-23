import React, { useMemo, useState } from 'react';
import { useTheme } from '../../context/ThemeContext';

function parseDateOnly(raw) {
  if (!raw) return null;
  const d = new Date(String(raw).split(',')[0].trim());
  if (Number.isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Interactive 7x5 day-of-week activity dot matrix matching the "Activity / This Month"
 * widget in the reference video.
 */
export default function ActivityMatrixWidget({ circulars = [] }) {
  const { isLight } = useTheme();
  const [hoveredCell, setHoveredCell] = useState(null);

  const cells = useMemo(() => {
    const dated = circulars
      .map((c) => parseDateOnly(c.date || c.raw_date))
      .filter(Boolean);

    // Anchor end date on latest circular date (or today) so real activity lights up clearly
    const anchor =
      dated.length > 0
        ? new Date(Math.max(...dated.map((d) => d.getTime())))
        : new Date();
    anchor.setHours(0, 0, 0, 0);

    // Align grid so columns correspond cleanly to M T W T F S S
    const anchorDayMon0 = (anchor.getDay() + 6) % 7; // Mon=0..Sun=6
    const endSunday = new Date(anchor);
    endSunday.setDate(anchor.getDate() + (6 - anchorDayMon0));

    const countsByKey = {};
    for (const d of dated) {
      const k = d.toISOString().slice(0, 10);
      countsByKey[k] = (countsByKey[k] || 0) + 1;
    }

    const totalCells = 35;
    const result = [];
    for (let i = totalCells - 1; i >= 0; i--) {
      const cellDate = new Date(endSunday);
      cellDate.setDate(endSunday.getDate() - i);
      const key = cellDate.toISOString().slice(0, 10);
      const count = countsByKey[key] || 0;
      const inFuture = cellDate.getTime() > anchor.getTime();
      result.push({
        key,
        label: cellDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        count,
        inFuture,
      });
    }
    return result;
  }, [circulars]);

  const dayHeaders = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const activeColor = isLight ? '#5B45C4' : '#C8BDF5';

  return (
    <div className="bg-[#13141C] border border-[#232533] rounded-2xl p-5 sm:p-6 flex flex-col justify-between min-h-[218px] relative">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="text-left">
          <h2 className="text-base font-bold text-[#F3F4F6] tracking-tight">Activity</h2>
          <div className="text-[11px] text-[#94A3B8]">
            {hoveredCell
              ? `${hoveredCell.label}: ${hoveredCell.count} circular(s)`
              : '35-Day Feed Cadence'}
          </div>
        </div>
        <span className="text-[10px] font-mono text-[#C8BDF5] bg-[#C8BDF5]/10 border border-[#C8BDF5]/25 px-2 py-0.5 rounded-full">
          Live
        </span>
      </div>

      {/* 7x5 Dot Matrix */}
      <div className="my-3 grid grid-cols-7 gap-2.5 place-items-center">
        {cells.map((cell, idx) => {
          const isHovered = hoveredCell?.key === cell.key;
          let size = 9;
          let bg = isLight ? 'rgba(24,24,32,0.12)' : 'rgba(255,255,255,0.12)';
          let shadow = 'none';

          if (!cell.inFuture && cell.count > 0) {
            size = cell.count >= 3 ? 16 : cell.count === 2 ? 14 : 12;
            bg = activeColor;
            shadow = `0 0 ${cell.count >= 2 ? 12 : 7}px ${
              isLight ? 'rgba(91, 69, 196, 0.45)' : 'rgba(200, 189, 245, 0.55)'
            }`;
          }

          return (
            <button
              key={cell.key}
              type="button"
              onMouseEnter={() => setHoveredCell(cell)}
              onMouseLeave={() => setHoveredCell(null)}
              aria-label={`${cell.label}: ${cell.count} circulars`}
              style={{
                width: `${isHovered ? Math.max(size, 14) : size}px`,
                height: `${isHovered ? Math.max(size, 14) : size}px`,
                backgroundColor: isHovered ? activeColor : bg,
                boxShadow: isHovered
                  ? `0 0 12px ${activeColor}`
                  : shadow,
                transition: `all 240ms cubic-bezier(0.22, 1, 0.36, 1) ${(idx % 7) * 18}ms`,
              }}
              className="rounded-full cursor-pointer focus:outline-none"
            />
          );
        })}
      </div>

      {/* Weekday Footer */}
      <div className="grid grid-cols-7 text-center text-[10px] font-semibold text-[#64748B] tracking-wider">
        {dayHeaders.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
    </div>
  );
}
