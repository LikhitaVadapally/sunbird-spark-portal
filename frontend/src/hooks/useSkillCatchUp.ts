import { useEffect, useState } from 'react';

export const SKILL_CATCH_UP_INTERVAL_MS = 5 * 1000;
export const SKILL_CATCH_UP_MAX_MS = 2 * 60 * 1000;

/**
 * Re-reads the skill profile every few seconds while `waitingFor` has codes, for at most
 * `SKILL_CATCH_UP_MAX_MS` per mount. Returns true while it is still re-reading.
 */
export function useSkillCatchUp(waitingFor: readonly string[], refetch: () => unknown): boolean {
  const active = waitingFor.length > 0;
  const [startedAt] = useState(Date.now);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    if (!active || expired) return;
    const id = setInterval(() => {
      if (Date.now() - startedAt >= SKILL_CATCH_UP_MAX_MS) {
        setExpired(true);
        return;
      }
      void refetch();
    }, SKILL_CATCH_UP_INTERVAL_MS);
    return () => clearInterval(id);
  }, [active, expired, refetch, startedAt]);

  return active && !expired;
}
