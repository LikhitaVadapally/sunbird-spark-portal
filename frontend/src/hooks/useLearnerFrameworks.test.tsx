import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFrameworkNames, useLearnerChannel, useLearnerFrameworkSearch } from './useLearnerFrameworks';
import { searchLearnerFrameworks } from '@/services/skill/learnerFrameworks';
import { readCompetencyFramework } from '@/services/skill/competencyFrameworkRead';

let rootOrgId: string | undefined = 'org1';
let profileLoading = false;
vi.mock('./useUserRead', () => ({
  useUserRead: () => ({ data: profileLoading ? undefined : { data: { response: { rootOrgId } } }, isLoading: profileLoading }),
}));
vi.mock('@/services/skill/learnerFrameworks', async (orig) => ({
  ...(await orig<typeof import('@/services/skill/learnerFrameworks')>()),
  searchLearnerFrameworks: vi.fn(),
}));
vi.mock('@/services/skill/competencyFrameworkRead', async (orig) => ({
  ...(await orig<typeof import('@/services/skill/competencyFrameworkRead')>()),
  readCompetencyFramework: vi.fn(),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  rootOrgId = 'org1';
  profileLoading = false;
});

describe('useLearnerChannel', () => {
  it("is the learner's root org, or empty until it is known", () => {
    expect(renderHook(() => useLearnerChannel()).result.current).toEqual({ channel: 'org1', isLoading: false });
    profileLoading = true;
    expect(renderHook(() => useLearnerChannel()).result.current).toEqual({ channel: '', isLoading: true });
  });
});

describe('useLearnerFrameworkSearch', () => {
  it("searches the learner's org once enabled", async () => {
    vi.mocked(searchLearnerFrameworks).mockResolvedValue([{ id: 'fw', name: 'Nursing' }]);
    const { result } = renderHook(() => useLearnerFrameworkSearch('nur', true), { wrapper });
    await waitFor(() => expect(result.current.frameworks).toHaveLength(1));
    expect(searchLearnerFrameworks).toHaveBeenCalledWith('org1', 'nur');
  });

  it('waits while disabled, or while the profile loads', () => {
    expect(renderHook(() => useLearnerFrameworkSearch('', false), { wrapper }).result.current.isLoading).toBe(false);
    profileLoading = true;
    const { result } = renderHook(() => useLearnerFrameworkSearch('', true), { wrapper });
    expect(searchLearnerFrameworks).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ isLoading: true, isError: false });
  });

  // e.g. the profile could not be read: say so, rather than spin forever
  it('reports an error when there is no org to search in', () => {
    rootOrgId = undefined;
    const { result } = renderHook(() => useLearnerFrameworkSearch('', true), { wrapper });
    expect(searchLearnerFrameworks).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ isLoading: false, isError: true });
  });
});

describe('useFrameworkNames', () => {
  it("names frameworks from their read, keeping the id when a read fails", async () => {
    vi.mocked(readCompetencyFramework).mockImplementation(async (id) => {
      if (id === 'gone') throw new Error('404');
      return { framework: { name: 'Nursing' } };
    });
    const { result } = renderHook(() => useFrameworkNames(['fw', 'gone', 'fw']), { wrapper });
    await waitFor(() => expect(result.current('fw')).toBe('Nursing'));
    expect(result.current('gone')).toBe('gone');
    expect(result.current('unknown')).toBe('unknown');
  });
});
