import React, { useEffect, useRef, useState } from 'react';

/**
 * Smoothly rolls a number from its previous value to `value` using easeOutCubic.
 */
export default function AnimatedNumber({ value = 0, duration = 900, decimals = 0, suffix = '' }) {
  const numericTarget = Number(value) || 0;
  const [display, setDisplay] = useState(0);
  const prevRef = useRef(0);

  useEffect(() => {
    const startVal = prevRef.current;
    const diff = numericTarget - startVal;
    if (diff === 0) {
      setDisplay(numericTarget);
      return;
    }

    let rafId = null;
    const startTime = performance.now();

    function tick(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startVal + diff * eased;
      setDisplay(current);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = numericTarget;
        setDisplay(numericTarget);
      }
    }

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [numericTarget, duration]);

  const formatted =
    decimals > 0
      ? display.toLocaleString(undefined, {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })
      : Math.round(display).toLocaleString();

  return (
    <span className="tabular-nums">
      {formatted}
      {suffix}
    </span>
  );
}
