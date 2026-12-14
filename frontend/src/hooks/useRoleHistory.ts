import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { skillService } from '@/services/skill';
import { buildRoleTimeline, historyEntries, type RoleTimeline } from '@/services/skill/roleHistory';
import { userManagementService } from '@/services/UserManagementService';
import { toFoundUser, type FoundUserWire } from '@/pages/user-management/competency-role/learnerLookup';
import { useUserId } from './useAuthInfo';

/** Query keys, exported so writes (target change, admin assign) can invalidate them. */
export const ROLE_HISTORY_KEY = 'roleHistory';
export const USER_ROLE_HISTORY_KEY = 'userRoleHistory';

interface TimelineQuery {
  timeline: RoleTimeline | undefined;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}

/** The signed-in learner's role history. */
export function useRoleHistory(): TimelineQuery {
  const userId = useUserId();
  const query = useQuery({
    queryKey: [ROLE_HISTORY_KEY, userId],
    queryFn: async () => historyEntries((await skillService.roleHistory()).data),
    enabled: Boolean(userId),
  });
  const timeline = useMemo(() => (query.data ? buildRoleTimeline(query.data) : undefined), [query.data]);
  return { timeline, isLoading: query.isLoading, isError: query.isError, refetch: () => void query.refetch() };
}

/** One learner's role history, for an admin. Nothing is fetched until there is a learner. */
export function useUserRoleHistory(learnerId: string | undefined): TimelineQuery {
  const query = useQuery({
    queryKey: [USER_ROLE_HISTORY_KEY, learnerId],
    queryFn: async () => historyEntries((await skillService.userRoleHistory(learnerId as string)).data),
    enabled: Boolean(learnerId),
  });
  const timeline = useMemo(() => (query.data ? buildRoleTimeline(query.data) : undefined), [query.data]);
  return { timeline, isLoading: query.isLoading, isError: query.isError, refetch: () => void query.refetch() };
}

/**
 * Display names for user ids (the admins who changed a role), in one search. A missing or failed
 * lookup leaves the id out, and the caller falls back to a generic "Admin".
 */
export function useUserNames(ids: string[]): Record<string, string> {
  const sorted = useMemo(() => [...new Set(ids)].sort((a, b) => a.localeCompare(b)), [ids]);
  const query = useQuery({
    queryKey: ['userNames', sorted],
    queryFn: async () => {
      const res = await userManagementService.findUsersByIds(sorted);
      const content = (res.data?.response?.content ?? []) as FoundUserWire[];
      const names: Record<string, string> = {};
      content.forEach((u) => {
        const found = toFoundUser(u);
        if (found) names[found.id] = found.label;
      });
      return names;
    },
    enabled: sorted.length > 0,
    staleTime: 5 * 60_000,
  });
  return query.data ?? {};
}
