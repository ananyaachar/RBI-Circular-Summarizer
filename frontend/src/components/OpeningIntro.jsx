import React, { useEffect, useRef, useState } from 'react';
import BrandLogo from './BrandLogo';

// Tracks within the SPA lifetime so navigating back to '/' via links
// doesn't replay the opening curtain, while fresh opens / refreshes do.
let hasPlayedOpeningIntro = false;

export function shouldPlayOpeningIntro() {
  if (hasPlayedOpeningIntro) return false;
  if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    return false;
  }
  return true;
}

/**
 * Full-screen opening splash curtain matching the reference launch animation:
 * 1) Dark top bar wipe + centered BrandLogo & "RBI CIRCULAR INTELLIGENCE" reveal
 * 2) Lockup fades upward smoothly
 * 3) Full-screen curtain sweeps downward to unveil the hero section
 */
export default function OpeningIntro({ onRevealHero, onComplete }) {
  const [stage, setStage] = useState('enter'); // 'enter' -> 'logo' -> 'fadeLogo' -> 'curtainDown' -> 'done'
  const revealRef = useRef(onRevealHero);
  const completeRef = useRef(onComplete);
  revealRef.current = onRevealHero;
  completeRef.current = onComplete;

  useEffect(() => {
    const t1 = setTimeout(() => setStage('logo'), 120);
    const t2 = setTimeout(() => setStage('fadeLogo'), 1550);
    const t3 = setTimeout(() => {
      setStage('curtainDown');
      revealRef.current?.();
    }, 1850);
    const t4 = setTimeout(() => {
      hasPlayedOpeningIntro = true;
      setStage('done');
      completeRef.current?.();
    }, 2680);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, []);

  if (stage === 'done') return null;

  const logoVisible = stage === 'logo';
  const fadingLogo = stage === 'fadeLogo' || stage === 'curtainDown';
  const droppingCurtain = stage === 'curtainDown';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[100] pointer-events-none overflow-hidden"
    >
      <div
        className="w-full h-full flex items-center justify-center relative border-t border-[#C8BDF5]/20"
        style={{
          backgroundColor: '#0B0C0E',
          backgroundImage:
            'radial-gradient(circle at 50% 45%, rgba(200, 189, 245, 0.14) 0%, rgba(19, 20, 28, 0.96) 48%, #0B0C0E 100%)',
          transform: droppingCurtain ? 'translateY(100%)' : 'translateY(0%)',
          transition: 'transform 820ms cubic-bezier(0.76, 0, 0.24, 1)',
        }}
      >
        {/* Subtle dark header bar silhouette clearing at 00:00 */}
        <div
          className="absolute top-0 inset-x-0 h-20 bg-[#07080B]/70"
          style={{
            opacity: stage === 'enter' ? 1 : 0,
            transition: 'opacity 400ms ease',
          }}
        />

        {/* Centered Brand Lockup */}
        <div
          className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-5 px-6 text-center"
          style={{
            opacity: logoVisible ? 1 : 0,
            transform: logoVisible
              ? 'translateY(0px) scale(1)'
              : fadingLogo
              ? 'translateY(-14px) scale(0.97)'
              : 'translateY(10px) scale(0.92)',
            transition:
              'opacity 560ms cubic-bezier(0.22, 1, 0.36, 1), transform 560ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <BrandLogo className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 drop-shadow-[0_0_24px_rgba(200,189,245,0.28)]" />

          <div className="text-xl sm:text-3xl md:text-4xl tracking-[0.14em] uppercase leading-tight select-none">
            <span className="font-extrabold text-[#C8BDF5]">RBI CIRCULAR</span>{' '}
            <span className="font-medium text-[#F3F4F6]">INTELLIGENCE</span>
          </div>
        </div>
      </div>
    </div>
  );
}
