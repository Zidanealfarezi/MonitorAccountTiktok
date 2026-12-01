import { useState, useEffect, useRef } from 'react';

/**
 * Smoothly animates numbers from 0 (or previous value) to target value using ease-out cubic
 */
export function useCountUp(target: number | null | undefined, duration = 850): number {
  const [currentVal, setCurrentVal] = useState<number>(0);
  const prevTargetRef = useRef<number>(0);

  useEffect(() => {
    const endVal = target ?? 0;
    const startVal = prevTargetRef.current;

    if (startVal === endVal) {
      setCurrentVal(endVal);
      return;
    }

    let animationFrameId: number;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Smooth ease-out cubic
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      const nextVal = Math.round(startVal + (endVal - startVal) * easeProgress);

      setCurrentVal(nextVal);

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(step);
      } else {
        setCurrentVal(endVal);
        prevTargetRef.current = endVal;
      }
    };

    animationFrameId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [target, duration]);

  return currentVal;
}
