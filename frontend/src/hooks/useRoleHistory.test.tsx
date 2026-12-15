import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useRoleHistory, useUserNames, useUserRoleHistory } from './useRoleHistory';
import { skillService } from '@/services/skill';
import { userManagementService } from '@/services/UserManagementService';

vi.mock('./useAuthInfo', () => ({ useUserId: () => 'me' }));
vi.mock('@/services/skill', () => ({
  skillService: { roleHistory: vi.fn(), userRoleHistory: vi.fn() },
}));
vi.mock('@/services/UserManagementService', () => ({
  userManagementService: { findUsersByIds: vi.fn() },
}));

const ROW = {
  frameworkId: 'fw',
  assignedRole: 'qa',
  targetRoles: ['lead'],
  source: 'HRMS',
  changedBy: 'admin-1',
  changedOn: '2026-12-09T09:59:35.323+00:00',
};
const ok = <T,>(data: T) => ({ data, status: 200, headers: {} });

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);

beforeEach(() => vi.clearAllMocks());

describe('useRoleHistory', () => {
  it("builds the learner's timeline from their history", async () => {
    vi.mocked(skillService.roleHistory).mockResolvedValue(ok({ history: [ROW] }));
    const { result } = renderHook(() => useRoleHistory(), { wrapper });
    await waitFor(() => expect(result.current.timeline).toBeDefined());
    expect(result.current.timeline?.tenures[0]).toMatchObject({ role: 'qa', by: { kind: 'admin', userId: 'admin-1' } });
  });
});

describe('useUserRoleHistory', () => {
  it("reads one learner's history, enveloped or not", async () => {
    vi.mocked(skillService.userRoleHistory).mockResolvedValue(ok({ result: { history: [ROW] } }));
    const { result } = renderHook(() => useUserRoleHistory('u1'), { wrapper });
    await waitFor(() => expect(result.current.timeline).toBeDefined());
    expect(skillService.userRoleHistory).toHaveBeenCalledWith('u1');
    expect(result.current.timeline?.tenures).toHaveLength(1);
  });

  it('waits for a learner', () => {
    renderHook(() => useUserRoleHistory(undefined), { wrapper });
    expect(skillService.userRoleHistory).not.toHaveBeenCalled();
  });
});

describe('useUserNames', () => {
  it('maps ids to labels in one search', async () => {
    vi.mocked(userManagementService.findUsersByIds).mockResolvedValue(
      ok({ response: { content: [{ id: 'a1', firstName: 'Priya', lastName: 'R', userName: 'priya' }] } })
    );
    const { result } = renderHook(() => useUserNames(['a1', 'a1']), { wrapper });
    await waitFor(() => expect(result.current).toEqual({ a1: 'Priya R (priya)' }));
    expect(userManagementService.findUsersByIds).toHaveBeenCalledWith(['a1']);
  });

  it('searches for nobody when there are no ids', () => {
    const { result } = renderHook(() => useUserNames([]), { wrapper });
    expect(result.current).toEqual({});
    expect(userManagementService.findUsersByIds).not.toHaveBeenCalled();
  });
});
