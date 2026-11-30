import { useRef } from "react";

interface UseMonthSwipeOptions {
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}

export function useMonthSwipe({ canPrev, canNext, onPrev, onNext }: UseMonthSwipeOptions) {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastWheelNavRef = useRef(0);

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || !e.changedTouches.length) return;
    const t = e.changedTouches[0];
    const dx = start.x - t.clientX;
    const dy = Math.abs(start.y - t.clientY);
    if (Math.abs(dx) > 45 && Math.abs(dx) > dy * 1.2) {
      if (dx > 0 && canNext) onNext();
      else if (dx < 0 && canPrev) onPrev();
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    if (Math.abs(e.deltaX) > 25 && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.2) {
      const now = Date.now();
      if (now - lastWheelNavRef.current < 350) return;
      lastWheelNavRef.current = now;
      if (e.deltaX > 0 && canNext) onNext();
      else if (e.deltaX < 0 && canPrev) onPrev();
    }
  };

  return { onTouchStart, onTouchEnd, onWheel };
}
