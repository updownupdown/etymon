import { useCallback, useEffect, useRef, useState } from 'react';

export interface SwipeOptions {
  enabled?: boolean;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  thresholdPx?: number;
}

export interface SwipeBindings {
  onTouchStart: (e: React.TouchEvent) => void;
  onTouchMove: (e: React.TouchEvent) => void;
  onTouchEnd: () => void;
  onTouchCancel: () => void;
}

/**
 * Mobile-first horizontal swipe detector with strict vertical-scroll lock so
 * vertical scrolling is never hijacked and horizontal pill rails stay native.
 */
export function useHorizontalSwipe({
  enabled = true,
  onSwipeLeft,
  onSwipeRight,
  thresholdPx = 54,
}: SwipeOptions): {
  bindings: SwipeBindings;
  offsetX: number;
  isDragging: boolean;
} {
  const startRef = useRef<{ x: number; y: number; t: number; locked: 'none' | 'h' | 'v' } | null>(null);
  const lastDxRef = useRef(0);
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled || e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [data-no-swipe], .pill-rail')) {
        return;
      }
      const touch = e.touches[0];
      startRef.current = { x: touch.clientX, y: touch.clientY, t: Date.now(), locked: 'none' };
      lastDxRef.current = 0;
    },
    [enabled]
  );

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      const st = startRef.current;
      if (!st || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - st.x;
      const dy = touch.clientY - st.y;

      if (st.locked === 'none') {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        // Require clearly horizontal intent before claiming the gesture
        if (Math.abs(dx) > Math.abs(dy) * 1.35) {
          if ((dx < 0 && !onSwipeLeft) || (dx > 0 && !onSwipeRight)) {
            st.locked = 'v';
            return;
          }
          st.locked = 'h';
          setIsDragging(true);
        } else {
          st.locked = 'v';
          return;
        }
      }

      if (st.locked === 'h') {
        lastDxRef.current = dx;
        const clamped = Math.max(-44, Math.min(44, dx * 0.42));
        setOffsetX(clamped);
      }
    },
    [onSwipeLeft, onSwipeRight]
  );

  const finish = useCallback(
    (cancelled: boolean) => {
      const st = startRef.current;
      startRef.current = null;
      const dx = lastDxRef.current;
      lastDxRef.current = 0;
      setIsDragging(false);
      setOffsetX(0);

      if (cancelled || !st || st.locked !== 'h') return;
      const elapsed = Date.now() - st.t;
      const isFlick = elapsed < 260 && Math.abs(dx) >= 34;
      if (Math.abs(dx) >= thresholdPx || isFlick) {
        if (dx < 0 && onSwipeLeft) onSwipeLeft();
        else if (dx > 0 && onSwipeRight) onSwipeRight();
      }
    },
    [onSwipeLeft, onSwipeRight, thresholdPx]
  );

  const onTouchEnd = useCallback(() => finish(false), [finish]);
  const onTouchCancel = useCallback(() => finish(true), [finish]);

  return {
    bindings: { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel },
    offsetX,
    isDragging,
  };
}

/**
 * Shared desktop Enter + mobile swipe-left advance hook for solved game boards.
 * Respects open modals, inputs, and other focused interactive controls.
 */
export function useGameAdvance(canAdvance: boolean, onAdvance: () => void) {
  const advanceRef = useRef(onAdvance);
  advanceRef.current = onAdvance;

  useEffect(() => {
    if (!canAdvance) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (document.querySelector('[role="dialog"], [role="menu"]')) return;
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
        // Let focused buttons/links (like "Open Word") perform their own click unless it is the Next button
        if ((tag === 'BUTTON' || tag === 'A') && !target.classList.contains('game-next-btn')) return;
      }
      e.preventDefault();
      advanceRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canAdvance]);

  return useHorizontalSwipe({
    enabled: canAdvance,
    onSwipeLeft: () => advanceRef.current(),
  });
}
