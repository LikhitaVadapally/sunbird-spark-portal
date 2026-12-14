import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { RoleHistoryDialog } from './RoleHistoryDialog';
import { useRoleHistory } from '@/hooks/useRoleHistory';
import { useSkillFrameworks } from '@/hooks/useSkillProfile';
import type { RoleTimeline } from '@/services/skill/roleHistory';

vi.mock('@/hooks/useAppI18n', () => ({
  useAppI18n: () => ({
    t: (k: string, p?: Record<string, unknown>) => (p ? `${k} ${JSON.stringify(p)}` : k),
    currentCode: 'en',
  }),
}));
vi.mock('@/hooks/useRoleHistory', () => ({ useRoleHistory: vi.fn() }));
vi.mock('@/hooks/useSkillProfile', () => ({ useSkillFrameworks: vi.fn() }));

const T0 = Date.parse('2026-12-09T09:59:31Z');
const timeline: RoleTimeline = {
  frameworkIds: ['fw'],
  tenures: [
    { frameworkId: 'fw', role: 'fqe', from: T0 + 1000, heldBeforeHistory: false, by: { kind: 'admin', userId: 'a1' } },
    { frameworkId: 'fw', role: 'old', from: T0, to: T0 + 1000, heldBeforeHistory: false, by: { kind: 'hrSystem' } },
  ],
  goals: [{ frameworkId: 'fw', role: 'react', change: 'added', on: T0, by: { kind: 'learner' } }],
};
const refetch = vi.fn();
const historyReturns = (over: Partial<ReturnType<typeof useRoleHistory>> = {}) =>
  vi.mocked(useRoleHistory).mockReturnValue({ timeline, isLoading: false, isError: false, refetch, ...over });

beforeEach(() => {
  vi.clearAllMocks();
  historyReturns();
  vi.mocked(useSkillFrameworks).mockReturnValue({
    metas: {
      fw: {
        frameworkId: 'fw', tierLabels: [], depth: 2, leafSkills: [], roles: {}, roleCodes: [],
        roleNames: { fqe: 'Frontend Quality Engineer', react: 'React Developer' },
      },
    },
    isLoading: false,
  });
});

describe('RoleHistoryDialog', () => {
  it('says since when the current role has been held, with the dialog closed', () => {
    render(<RoleHistoryDialog />);
    expect(screen.getByTestId('role-history-since')).toHaveTextContent('skillProfile.roleHistory.since');
    expect(screen.queryByTestId('role-history-dialog')).not.toBeInTheDocument();
  });

  it('leaves out the since date when it is unknown or there is no current role', () => {
    const [current, past] = timeline.tenures as [RoleTimeline['tenures'][number], RoleTimeline['tenures'][number]];
    historyReturns({ timeline: { ...timeline, tenures: [{ ...current, heldBeforeHistory: true }, past] } });
    const { unmount } = render(<RoleHistoryDialog />);
    expect(screen.queryByTestId('role-history-since')).not.toBeInTheDocument();
    unmount();
    historyReturns({ timeline: { ...timeline, tenures: [past] } });
    render(<RoleHistoryDialog />);
    expect(screen.queryByTestId('role-history-since')).not.toBeInTheDocument();
    expect(screen.getByTestId('role-history-open')).toBeInTheDocument();
  });

  it('opens the timeline with role names, falling back to the code', () => {
    render(<RoleHistoryDialog />);
    fireEvent.click(screen.getByTestId('role-history-open'));
    const dialog = screen.getByTestId('role-history-dialog');
    expect(dialog).toHaveTextContent('Frontend Quality Engineer');
    expect(dialog).toHaveTextContent('old');
  });

  it('words who made a change without naming anyone', () => {
    render(<RoleHistoryDialog />);
    fireEvent.click(screen.getByTestId('role-history-open'));
    const [current, past] = screen.getAllByTestId('role-timeline-tenure');
    expect(current).toHaveTextContent('skillProfile.roleHistory.byOrganisation');
    expect(current).not.toHaveTextContent('a1');
    expect(past).toHaveTextContent('skillProfile.roleHistory.byHrSystem');
  });

  it('leaves target-role (goal) changes out', () => {
    render(<RoleHistoryDialog />);
    fireEvent.click(screen.getByTestId('role-history-open'));
    expect(screen.queryByTestId('role-timeline-goals-toggle')).not.toBeInTheDocument();
    expect(screen.getByTestId('role-history-dialog')).not.toHaveTextContent('React Developer');
  });

  it('offers a retry when loading fails', () => {
    historyReturns({ timeline: undefined, isError: true });
    render(<RoleHistoryDialog />);
    fireEvent.click(screen.getByTestId('role-history-open'));
    fireEvent.click(screen.getByText('retry'));
    expect(refetch).toHaveBeenCalled();
  });

  it('shows loading while the history is fetched', () => {
    historyReturns({ timeline: undefined, isLoading: true });
    render(<RoleHistoryDialog />);
    fireEvent.click(screen.getByTestId('role-history-open'));
    expect(screen.getByText('loading')).toBeInTheDocument();
  });
});
