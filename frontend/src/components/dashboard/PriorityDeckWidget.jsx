import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Layers, ChevronLeft, ChevronRight } from 'lucide-react';
import AnimatedNumber from './AnimatedNumber';
import { useTheme } from '../../context/ThemeContext';

/**
 * Stacked 3-card interactive deck matching the top-left widget in the reference video.
 * Displays top priority RBI circulars; clicking cycles the active card smoothly to front.
 */
export default function PriorityDeckWidget({ circulars = [] }) {
  const { isLight } = useTheme();
  const deck = circulars.slice(0, 3);
  const [activeIndex, setActiveIndex] = useState(0);

  if (deck.length === 0) {
    return (
      <div className="bg-[#13141C] border border-[#232533] rounded-2xl p-6 flex flex-col justify-between min-h-[260px]">
        <div className="text-sm font-semibold text-[#F3F4F6] text-center">Priority Circulars</div>
        <div className="text-xs text-[#94A3B8] text-center py-8">Loading circulars...</div>
      </div>
    );
  }

  const cycleCard = (dir = 1) => {
    setActiveIndex((prev) => (prev + dir + deck.length) % deck.length);
  };

  return (
    <div className="bg-[#13141C] border border-[#232533] rounded-2xl p-5 sm:p-6 flex flex-col justify-between min-h-[268px] relative overflow-hidden">
      {/* Header matching centered title in reference video */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
          Top Deck
        </span>
        <h2 className="text-sm font-semibold text-[#F3F4F6] tracking-tight">
          Priority Circulars
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => cycleCard(-1)}
            aria-label="Previous circular card"
            className="p-1 rounded-md text-[#94A3B8] hover:text-[#F3F4F6] hover:bg-[#181924] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => cycleCard(1)}
            aria-label="Next circular card"
            className="p-1 rounded-md text-[#94A3B8] hover:text-[#F3F4F6] hover:bg-[#181924] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Stacked 3D Card Fan */}
      <div className="relative h-[176px] mt-3 select-none">
        {deck.map((item, idx) => {
          const offset = (idx - activeIndex + deck.length) % deck.length;
          // offset 0 = front card, 1 = middle card peeking above, 2 = back card peeking top
          const translateY = offset === 0 ? 28 : offset === 1 ? 14 : 0;
          const scale = offset === 0 ? 1 : offset === 1 ? 0.94 : 0.88;
          const zIndex = offset === 0 ? 30 : offset === 1 ? 20 : 10;
          const opacity = offset === 0 ? 1 : offset === 1 ? 0.78 : 0.55;

          const isFront = offset === 0;
          const cardBg = isFront
            ? isLight
              ? 'linear-gradient(135deg, rgba(214,206,250,0.92) 0%, rgba(255,255,255,0.92) 55%, rgba(235,230,252,0.95) 100%)'
              : 'linear-gradient(135deg, rgba(200,189,245,0.28) 0%, rgba(28,27,42,0.92) 55%, rgba(19,20,28,0.96) 100%)'
            : isLight
            ? 'rgba(244, 241, 236, 0.88)'
            : 'rgba(24, 25, 36, 0.88)';

          return (
            <div
              key={item.id || idx}
              onClick={() => setActiveIndex(idx)}
              style={{
                transform: `translateY(${translateY}px) scale(${scale})`,
                zIndex,
                opacity,
                background: cardBg,
                transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), opacity 350ms ease',
              }}
              className={`absolute inset-x-0 top-0 h-[144px] rounded-xl p-4 border cursor-pointer flex flex-col justify-between backdrop-blur-md shadow-xl ${
                isFront
                  ? 'border-[#C8BDF5]/50'
                  : 'border-[#232533] hover:border-[#C8BDF5]/30'
              }`}
            >
              {/* Top row: Icon + doc badge + open link */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-md bg-[#C8BDF5]/20 border border-[#C8BDF5]/40 flex items-center justify-center text-[#C8BDF5] shrink-0">
                    <Layers className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] truncate">
                    {item.doc_type ? item.doc_type.replace('_', ' ') : 'Directive'}
                  </span>
                </div>
                {isFront && (
                  <Link
                    to={`/app/circulars/${item.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#C8BDF5] hover:underline shrink-0"
                  >
                    <span>Open</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </Link>
                )}
              </div>

              {/* Middle metric + concise title */}
              <div className="text-left my-auto">
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-[#F3F4F6] tracking-tight">
                    {isFront ? (
                      <AnimatedNumber value={item.must_count ?? item.actions_count ?? 0} duration={550} />
                    ) : (
                      item.must_count ?? item.actions_count ?? 0
                    )}
                  </span>
                  <span className="text-[11px] font-semibold text-[#C8BDF5]">
                    MUST directives
                  </span>
                </div>
                <p className="text-xs text-[#CBD5E1] font-medium truncate mt-0.5">
                  {item.title}
                </p>
              </div>

              {/* Bottom ref bar (like card digits in video) */}
              <div className="flex items-center justify-between text-[10px] font-mono text-[#94A3B8] pt-1 border-t border-[#232533]/60">
                <span className="truncate">{item.ref || `RBI-ID-${item.id}`}</span>
                <span className="shrink-0 ml-2">{item.date ? item.date.split(',')[0] : ''}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
