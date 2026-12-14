import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LearnerRoleHistory } from './LearnerRoleHistory';
import { useUserNames, useUserRoleHistory } from '@/hooks/useRoleHistory';
import { useSkillFrameworks } from '@/hooks/useSkillProfile';
import type { RoleTimeline } from '@/services/skill/roleHistory';

vi.mock('@/hooks/useAppI18n', () => ({
  useAppI18n: () => ({
    t: (k: string, p?: Record<string, unknown>) => (p ? `${k} ${JSON.stringify(p)}` : k),
    currentCode: 'en',
  }),
}));
vi.mock('@/hooks/useRoleHistory', () => ({ useUserRoleHistory: vi.fn(), useUserNames: vi.fn() }));
vi.mock('@/hooks/useSkillProfile', () => ({ useSkillFrameworks: vi.fn() }));

const T0 = Date.parse('2026-12-09T09:59:31Z');
const timeline: RoleTimeline = {
  frameworkIds: ['fw'],
  tenures: [
    { frameworkId: 'fw', role: 'fqe', from: T0 + 2000, heldBeforeHistory: false, by: { kind: 'admin', userId: 'known' } },
    { frameworkId: 'fw', role: 'qa', from: T0 + 1000, to: T0 + 2000, heldBeforeHistory: false, by: { kind: 'admin', userId: 'gone' } },
  ],
  goals: [{ frameworkId: 'fw', role: 'react', change: 'added', on: T0, by: { kind: 'learner' } }],
};
const refetch = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useUserRoleHistory).mockReturnValue({ timeline, isLoading: false, isError: false, refetch });
  vi.mocked(useUserNames).mockReturnValue({ known: 'Priya R (priya)' });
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

describe('LearnerRoleHistory', () => {
  it("loads the given learner's history and looks up each admin once", () => {
    render(<LearnerRoleHistory learnerId="u1" />);
    expect(useUserRoleHistory).toHaveBeenCalledWith('u1');
    expect(useUserNames).toHaveBeenLastCalledWith(['known', 'gone']);
  });

  it('names admins it found and says "Admin" for the rest', () => {
    render(<LearnerRoleHistory learnerId="u1" />);
    const [current, past] = screen.getAllByTestId('learner-role-timeline-tenure');
    expect(current).toHaveTextContent('Frontend Quality Engineer');
    expect(current).toHaveTextContent('Priya R (priya)');
    expect(past).toHaveTextContent('userManagement.competencyRole.history.byAdmin');
  });

  it('shows goal changes open, credited to the learner', () => {
    render(<LearnerRoleHistory learnerId="u1" />);
    const goals = screen.getByTestId('learner-role-timeline-goals');
    expect(goals).toHaveTextContent('React Developer');
    expect(goals).toHaveTextContent('userManagement.competencyRole.history.byLearner');
  });

  it('offers a retry when loading fails', () => {
    vi.mocked(useUserRoleHistory).mockReturnValue({ timeline: undefined, isLoading: false, isError: true, refetch });
    render(<LearnerRoleHistory learnerId="u1" />);
    fireEvent.click(screen.getByText('retry'));
    expect(refetch).toHaveBeenCalled();
  });
});
