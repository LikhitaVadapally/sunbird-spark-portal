import { useMemo } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useUserRead } from './useUserRead';
import { competencyFrameworkReadKey, FRAMEWORK_STALE_MS, readCompetencyFramework } from '@/services/skill/competencyFrameworkRead';
import { frameworkNameOf, searchLearnerFrameworks, type FrameworkOption } from '@/services/skill/learnerFrameworks';

/** The learner's root org - the channel their org's frameworks are published under. */
export function useLearnerChannel(): { channel: string; isLoading: boolean } {
  const { data, isLoading } = useUserRead();
  return { channel: data?.data?.response?.rootOrgId ?? '', isLoading };
}

/**
 * The org's Live competency frameworks matching `query` (searched on the server). `enabled` keeps
 * the picker from searching until it is open. With no org to search in (profile unreadable) it
 * reports an error rather than loading forever.
 */
export function useLearnerFrameworkSearch(
  query: string,
  enabled: boolean
): { frameworks: FrameworkOption[]; isLoading: boolean; isError: boolean; isPlaceholder: boolean } {
  const { channel, isLoading: channelLoading } = useLearnerChannel();
  const q = useQuery({
    queryKey: ['learnerFrameworks', channel, query.trim().toLowerCase()],
    queryFn: () => searchLearnerFrameworks(channel, query),
    enabled: enabled && Boolean(channel),
    staleTime: FRAMEWORK_STALE_MS,
    placeholderData: (prev) => prev,
  });
  return {
    frameworks: q.data ?? [],
    isLoading: enabled && (channelLoading || q.isLoading),
    isError: q.isError || (enabled && !channel && !channelLoading),
    /** Still showing an earlier search's results while this one loads. */
    isPlaceholder: q.isPlaceholderData,
  };
}

/**
 * Display names for framework ids, from the same cached framework read the skill names use, so a
 * framework already on the page costs nothing. An unreadable framework keeps its id.
 */
export function useFrameworkNames(frameworkIds: string[]): (frameworkId: string) => string {
  const key = JSON.stringify([...new Set(frameworkIds.filter(Boolean))].sort((a, b) => a.localeCompare(b)));
  const ids = useMemo(() => JSON.parse(key) as string[], [key]);
  const names = useQueries({
    queries: ids.map((id) => ({
      queryKey: competencyFrameworkReadKey(id),
      queryFn: () => readCompetencyFramework(id),
      staleTime: FRAMEWORK_STALE_MS,
      retry: false,
      select: frameworkNameOf,
    })),
    combine: (results) => results.map((r) => r.data),
  });
  return useMemo(() => {
    const byId = new Map(ids.map((id, i) => [id, names[i]]));
    return (frameworkId: string) => byId.get(frameworkId) ?? frameworkId;
  }, [ids, names]);
}
