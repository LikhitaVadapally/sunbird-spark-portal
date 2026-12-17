import type { AssessmentReadResponse } from '../../types/viewerServiceTypes';

/** One normalised `/assessment/v1/read` entry, keyed by whichever id field the item carried. */
export interface AssessmentReadEntry {
  contentId: string;
  score: number;
  maxScore: number;
  attempts?: number;
}

type AssessmentReadItem = NonNullable<AssessmentReadResponse['assessments']>[number];

/** The service returns `assessments`, one item per attempt; `response`/`contents` are older shapes. */
export function getAssessmentReadItems(response: AssessmentReadResponse | undefined | null): AssessmentReadItem[] {
  return response?.assessments ?? response?.response ?? response?.contents ?? [];
}

/**
 * Raw `/assessment/v1/read` items as a `contentId -> entry` map: the best attempt's score, and how
 * many attempts there were. Items with no id or no numeric score are dropped.
 */
export function buildAssessmentReadMap(
  response: AssessmentReadResponse | undefined | null
): Record<string, AssessmentReadEntry> {
  const onePerAttempt = Array.isArray(response?.assessments);
  const map: Record<string, AssessmentReadEntry> = {};
  getAssessmentReadItems(response).forEach((item) => {
    const contentId = item.contentId ?? item.identifier;
    if (!contentId || typeof item.score !== 'number') return;
    const previous = map[contentId];
    const attempts = onePerAttempt ? (previous?.attempts ?? 0) + 1 : item.attempts;
    const best =
      previous && previous.score >= item.score
        ? previous
        : { contentId, score: item.score, maxScore: typeof item.max_score === 'number' ? item.max_score : 0 };
    map[contentId] = { ...best, ...(typeof attempts === 'number' ? { attempts } : {}) };
  });
  return map;
}
