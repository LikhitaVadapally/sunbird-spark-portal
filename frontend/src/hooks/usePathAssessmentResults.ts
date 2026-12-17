import { useMemo } from 'react';
import type { useLearningPath } from './useLearningPath';
import { useAssessmentReadMap, useStoredAssessmentScores } from './useAssessmentScores';
import {
  mergeAssessmentSources,
  resolveAssessmentInfo,
  type LPAssessmentInfo,
} from '@/services/learningPath/learningPathAssessment';

/**
 * Best score and attempts for a path's prior and outcome assessments. Attempts are saved against the
 * path, not the assessment course. The server's copy wins; the local one covers a submit the server
 * has not returned yet.
 */
export function usePathAssessmentResults(
  pathId: string | undefined,
  { model, pathSummary, enrollment }: ReturnType<typeof useLearningPath>
): { prior: LPAssessmentInfo | null; outcome: LPAssessmentInfo | null } {
  const { priorAssessment, outcomeAssessment } = model;
  const leafIds = useMemo(
    () => [...(priorAssessment?.leafIds ?? []), ...(outcomeAssessment?.leafIds ?? [])],
    [priorAssessment, outcomeAssessment]
  );
  const localScores = useStoredAssessmentScores(pathId);
  const serverScores = useAssessmentReadMap(pathId, enrollment.effectiveContextId, leafIds);
  const scores = mergeAssessmentSources(pathSummary, localScores, serverScores);
  return {
    prior: resolveAssessmentInfo(priorAssessment?.identifier, priorAssessment?.leafIds, scores) ?? null,
    outcome: resolveAssessmentInfo(outcomeAssessment?.identifier, outcomeAssessment?.leafIds, scores) ?? null,
  };
}
