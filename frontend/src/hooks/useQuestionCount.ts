import { useQueries } from '@tanstack/react-query';
import { questionSetService } from '@/services/QuestionSetService';
import { collectQuestionIds } from '@/services/players/questionIds';
import { dynamicAssessForLearner } from '@/services/players/dynamicAssessSubset';
import { useUserId } from './useAuthInfo';

/**
 * How many questions an assessment course asks, over all its question sets. The path's own data only
 * lists the question sets, so each one's structure is read. Undefined while loading, or when one
 * can't be read (offline, or an item that isn't a question set).
 */
export function useQuestionCount(questionSetIds: string[]): number | undefined {
  const userId = useUserId();
  const counts = useQueries({
    queries: questionSetIds.map((id) => ({
      queryKey: ['questionCount', id, userId],
      queryFn: async () => {
        const { questionset: questionSet } = await questionSetService.getHierarchy<{
          questionset?: Parameters<typeof collectQuestionIds>[0];
        }>(id);
        if (!questionSet) throw new Error(`No question set in the response for ${id}`);
        // A dynamic question set asks each learner only part of its pool.
        return collectQuestionIds(dynamicAssessForLearner(questionSet, userId)).length;
      },
      staleTime: 5 * 60 * 1000,
      retry: 1,
    })),
  });
  if (counts.length === 0 || counts.some((c) => c.data === undefined)) return undefined;
  return counts.reduce((sum, c) => sum + (c.data ?? 0), 0);
}
