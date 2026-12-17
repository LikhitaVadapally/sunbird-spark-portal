import { useEffect } from 'react';
import { useInvalidateViewerSummary } from './useViewerSummary';

export const UNLOCK_REFRESH_INTERVAL_MS = 2000;
export const UNLOCK_REFRESH_LIMIT = 10;

/**
 * The service enrols the learner in the next course shortly after they finish one. While that is
 * pending, refetch the summary so the course unlocks without a page reload. Gives up after
 * `UNLOCK_REFRESH_LIMIT` tries, so a path that never advances is not polled forever.
 */
export function useRefreshWhileUnlocking(isWaiting: boolean): void {
  const invalidateSummary = useInvalidateViewerSummary();

  useEffect(() => {
    if (!isWaiting) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (tries >= UNLOCK_REFRESH_LIMIT) clearInterval(timer);
      void invalidateSummary();
    }, UNLOCK_REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isWaiting, invalidateSummary]);
}
