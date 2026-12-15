import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useSkillGap, useSkillRecommend, useUpdateTargetRoles } from './useRoleReadiness';
import type { SkillGap } from '../types/skillServiceTypes';

const { gapRead, recommend, updateTargetRoles } = vi.hoisted(() => ({
  gapRead: vi.fn(),
  recommend: vi.fn(),
  updateTargetRoles: vi.fn(),
}));

vi.mock('@/services/skill', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/skill')>()),
  skillService: { gapRead, recommend, updateTargetRoles },
}));

let mockUserId: string | null = 'u1';
vi.mock('./useAuthInfo', () => ({ useUserId: () => mockUserId }));

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const gap: SkillGap = {
  frameworkId: 'fw',
  targets: [
    { role: 'officer', frameworkId: 'fw', measurable: true, readiness: 50, required: 2, met: 1, outstanding: ['b'], held: ['a'] },
    { role: 'dispenser', frameworkId: 'rx', measurable: true, readiness: 0, required: 1, met: 0, outstanding: ['p'], held: [] },
  ],
  resolved: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  mockUserId = 'u1';
});

describe('useSkillGap', () => {
  it('reads readiness without naming a framework, so the service uses the learner own', async () => {
    gapRead.mockResolvedValue({ data: { frameworkId: 'fw', current: null, targets: [] } });
    const { result } = renderHook(() => useSkillGap(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.gap?.frameworkId).toBe('fw'));
    expect(gapRead).toHaveBeenCalledWith();
  });

  it('waits for a signed-in user', () => {
    mockUserId = null;
    renderHook(() => useSkillGap(), { wrapper: wrapper() });
    expect(gapRead).not.toHaveBeenCalled();
  });

  it('surfaces a failed read', async () => {
    gapRead.mockRejectedValue(new Error('down'));
    const { result } = renderHook(() => useSkillGap(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe('useSkillRecommend', () => {
  it('always names the role it recommends for', async () => {
    recommend.mockResolvedValue({ data: { role: 'officer', skills: ['b'], candidates: [] } });
    const { result } = renderHook(() => useSkillRecommend('fw', 'officer'), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.recommendation?.role).toBe('officer'));
    expect(recommend).toHaveBeenCalledWith({ frameworkId: 'fw', role: 'officer' });
  });

  it('does not ask without a role', () => {
    renderHook(() => useSkillRecommend('fw', undefined), { wrapper: wrapper() });
    expect(recommend).not.toHaveBeenCalled();
  });
});

describe('useUpdateTargetRoles', () => {
  // role/update replaces one framework's stored set: dropping its other targets would erase them,
  // and sending another framework's targets would copy them in.
  it("sends that framework's kept targets along with the added one, and no other framework's", async () => {
    updateTargetRoles.mockResolvedValue({ data: {} });
    const { result } = renderHook(() => useUpdateTargetRoles(gap), { wrapper: wrapper() });
    await act(() => result.current.mutateAsync({ frameworkId: 'fw', add: 'supervisor' }));
    expect(updateTargetRoles).toHaveBeenCalledWith({ frameworkId: 'fw', targetRoles: ['officer', 'supervisor'] });
  });

  it("removes a target from its own framework, even when it isn't the current role's", async () => {
    updateTargetRoles.mockResolvedValue({ data: {} });
    const { result } = renderHook(() => useUpdateTargetRoles(gap), { wrapper: wrapper() });
    await act(() => result.current.mutateAsync({ frameworkId: 'rx', remove: 'dispenser' }));
    expect(updateTargetRoles).toHaveBeenCalledWith({ frameworkId: 'rx', targetRoles: [] });
  });

  it('refuses to save without a framework', async () => {
    const { result } = renderHook(() => useUpdateTargetRoles(gap), { wrapper: wrapper() });
    await expect(result.current.mutateAsync({ frameworkId: '', add: 'x' })).rejects.toThrow();
    expect(updateTargetRoles).not.toHaveBeenCalled();
  });

  // A second change built from the old gap would resend or drop the first, so the save only
  // finishes once the gap has been re-read.
  it('stays pending until the gap has been re-read', async () => {
    gapRead.mockResolvedValueOnce({ data: { frameworkId: 'fw', current: null, targets: [] } });
    let finishReread: (v: unknown) => void = () => {};
    gapRead.mockReturnValueOnce(new Promise((r) => (finishReread = r)));
    updateTargetRoles.mockResolvedValue({ data: {} });
    const { result } = renderHook(() => ({ gap: useSkillGap(), save: useUpdateTargetRoles(gap) }), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.gap.gap).toBeDefined());
    act(() => result.current.save.mutate({ frameworkId: 'fw', add: 'supervisor' }));
    await waitFor(() => expect(gapRead).toHaveBeenCalledTimes(2));
    expect(result.current.save.isPending).toBe(true);
    await act(async () => finishReread({ data: { frameworkId: 'fw', current: null, targets: [] } }));
    await waitFor(() => expect(result.current.save.isPending).toBe(false));
  });
});
