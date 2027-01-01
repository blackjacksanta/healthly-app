'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export const DEFAULT_EXIT_DURATION_MS = 260;

/**
 * Tracks IDs that are currently playing an exit animation before removal from state.
 * Call `markRemoving(id, onAfterDelay)` to animate an item out smoothly without a reload.
 */
export function useAnimatedRemoval(durationMs = DEFAULT_EXIT_DURATION_MS) {
  const [removingIds, setRemovingIds] = useState<Set<string>>(() => new Set());
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const isRemoving = useCallback((id: string) => removingIds.has(id), [removingIds]);

  const cancelRemove = useCallback((id: string) => {
    const existing = timersRef.current.get(id);
    if (existing) {
      clearTimeout(existing);
      timersRef.current.delete(id);
    }
    setRemovingIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const triggerRemove = useCallback(
    (id: string, onRemove: () => void, customDelayMs?: number) => {
      if (timersRef.current.has(id)) return;
      setRemovingIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });
      const delay = customDelayMs ?? durationMs;
      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        onRemove();
        setRemovingIds((prev) => {
          if (!prev.has(id)) return prev;
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }, delay);
      timersRef.current.set(id, timer);
    },
    [durationMs],
  );

  return { removingIds, isRemoving, triggerRemove, cancelRemove };
}

/**
 * Smoothly animates a list row (`<li>`) in on mount and collapses its height + fades out when removing.
 */
export function AnimatedListItem({
  isRemoving = false,
  className = '',
  children,
}: {
  isRemoving?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <li
      data-removing={isRemoving ? 'true' : 'false'}
      aria-hidden={isRemoving || undefined}
      className={`animated-list-row animate-item-in ${className}`}
    >
      <div className="animated-list-row-inner">{children}</div>
    </li>
  );
}

/**
 * Smoothly animates a card (`<article>`) in on mount and scales/fades out when removing.
 */
export function AnimatedCard({
  isRemoving = false,
  className = '',
  children,
}: {
  isRemoving?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <article
      data-removing={isRemoving ? 'true' : 'false'}
      aria-hidden={isRemoving || undefined}
      className={`animated-card-exit animate-card-in ${className}`}
    >
      {children}
    </article>
  );
}
