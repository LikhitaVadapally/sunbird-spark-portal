import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RoleReadinessSection } from './RoleReadinessSection';
import type { CompetencyFrameworkMeta, Recommendation, RoleGap, SkillGap } from '@/types/skillServiceTypes';

vi.mock('@/hooks/useAppI18n', () => ({
  useAppI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${JSON.stringify(params)}` : key),
  }),
}));

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mockToast }) }));

const meta: CompetencyFrameworkMeta = {
  frameworkId: 'fw',
  tierLabels: [],
  depth: 3,
  leafSkills: ['a', 'b', 'c'],
  roles: { 'icu-nurse': ['a', 'b'], officer: ['a', 'c'], supervisor: ['b'] },
  roleNames: { 'icu-nurse': 'ICU Nurse', officer: 'Nursing Officer', supervisor: 'Supervisor', 'old-role': 'Old Role' },
  roleCodes: ['icu-nurse', 'officer', 'supervisor'],
};
const pharmacy: CompetencyFrameworkMeta = {
  ...meta,
  frameworkId: 'rx',
  roles: { dispenser: ['p'] },
  roleNames: { dispenser: 'Dispenser' },
  roleCodes: ['dispenser'],
};
const allMetas: Record<string, CompetencyFrameworkMeta> = { fw: meta, rx: pharmacy };
let roleNames: Record<string, string> = {};
let orgFrameworks: Array<{ id: string; name: string }> = [];
const frameworkNames: Record<string, string> = { fw: 'Nursing', rx: 'Pharmacy' };
vi.mock('@/hooks/useLearnerFrameworks', () => ({
  useFrameworkNames: () => (id: string) => frameworkNames[id] ?? id,
  useLearnerFrameworkSearch: () => ({ frameworks: orgFrameworks, isLoading: false, isError: false }),
}));
// The picker has its own tests; here it only has to hand back a pick.
vi.mock('./targetPicker/TargetRolePicker', () => ({
  TargetRolePicker: ({ onAdd }: { onAdd: (fw: string, code: string) => void }) => (
    <button type="button" data-testid="add-target-role" onClick={() => onAdd('rx', 'dispenser')} />
  ),
}));
vi.mock('@/hooks/useSkillProfile', () => ({
  useSkillProfile: () => ({ skills: [] }),
  useSkillFrameworks: (ids: string[]) => ({
    metas: Object.fromEntries(ids.filter((id) => id in allMetas).map((id) => [id, allMetas[id]])),
  }),
  // Names from the role's own framework; unresolved unless a test provides them.
  useSkillLabels: () => ({
    labelOf: (code: string) => (roleNames[code] ? { name: roleNames[code], resolved: true } : { name: code, resolved: false }),
    isLoading: false,
  }),
}));

const roleGap = (role: string, over: Partial<RoleGap> = {}): RoleGap => ({
  role,
  frameworkId: 'fw',
  measurable: true,
  readiness: 50,
  required: 2,
  met: 1,
  outstanding: ['b'],
  held: ['a'],
  ...over,
});

let gapState: { gap?: SkillGap; isLoading: boolean; isError: boolean };
let recommendation: Recommendation | undefined;
const mutate = vi.fn();
const refetch = vi.fn();
const recommendFor = vi.fn();
vi.mock('./RoleHistoryDialog', () => ({ RoleHistoryDialog: () => <button data-testid="role-history-open" /> }));
vi.mock('@/hooks/useRoleReadiness', () => ({
  useSkillGap: () => ({ ...gapState, refetch }),
  useSkillRecommend: (fw: string | undefined, role: string | undefined) => {
    recommendFor(fw, role);
    return { recommendation };
  },
  useUpdateTargetRoles: () => ({ mutate, isPending: false }),
}));

const labelOf = (code: string) => ({ name: `Skill ${code}`, resolved: true });
const renderSection = () =>
  render(
    <MemoryRouter>
      <RoleReadinessSection labelOf={labelOf} />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  gapState = {
    gap: { frameworkId: 'fw', current: roleGap('icu-nurse'), targets: [roleGap('officer', { outstanding: ['c'] })], resolved: true },
    isLoading: false,
    isError: false,
  };
  recommendation = undefined;
  roleNames = {};
  orgFrameworks = [];
});

describe('RoleReadinessSection', () => {
  it('shows readiness for the assigned role and each target, with held and missing skills named', () => {
    renderSection();
    const assigned = screen.getByTestId('role-card-icu-nurse');
    expect(within(assigned).getByText('ICU Nurse')).toBeInTheDocument();
    expect(within(assigned).getByText('50%')).toBeInTheDocument();
    expect(within(assigned).getByText('Skill b')).toBeInTheDocument();
    expect(within(screen.getByTestId('role-card-icu-nurse-held')).getByText('Skill a')).toBeInTheDocument();
    expect(within(screen.getByTestId('role-card-officer')).getByText('Skill c')).toBeInTheDocument();
    // The assigned role is an admin's: it has no remove control.
    expect(screen.queryByTestId('remove-role-icu-nurse')).not.toBeInTheDocument();
    // Role history sits at the foot of the Current role card, not in the section header.
    expect(within(assigned).getByTestId('role-history-open')).toBeInTheDocument();
    expect(screen.getAllByTestId('role-history-open')).toHaveLength(1);
  });

  it("saves a picked target to the picked role's own framework", () => {
    renderSection();
    fireEvent.click(screen.getByTestId('add-target-role'));
    expect(mutate).toHaveBeenCalledWith({ frameworkId: 'rx', add: 'dispenser' }, expect.any(Object));
  });

  it('names each card\'s framework, and names a target from another framework from that one', () => {
    gapState.gap!.targets = [roleGap('dispenser', { frameworkId: 'rx', outstanding: ['p'] })];
    renderSection();
    expect(screen.getByTestId('role-card-icu-nurse-framework')).toHaveTextContent('Nursing');
    const target = screen.getByTestId('role-card-dispenser');
    expect(within(target).getByText('Dispenser')).toBeInTheDocument();
    expect(screen.getByTestId('role-card-dispenser-framework')).toHaveTextContent('Pharmacy');
  });

  it('removes a target and toasts when the save fails', () => {
    mutate.mockImplementation((_c: unknown, opts: { onError: () => void }) => opts.onError());
    renderSection();
    fireEvent.click(screen.getByTestId('remove-role-officer'));
    expect(mutate).toHaveBeenCalledWith({ frameworkId: 'fw', remove: 'officer' }, expect.any(Object));
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ title: 'skillProfile.saveError' }));
  });

  it('says no role is assigned instead of showing 0%, and prompts for a target', () => {
    gapState.gap = { frameworkId: 'fw', targets: [], resolved: true };
    orgFrameworks = [{ id: 'fw', name: 'Nursing' }];
    renderSection();
    expect(screen.getByTestId('role-card-unassigned')).toHaveTextContent('skillProfile.currentRoleUnset');
    // Past roles can exist without a current one, so the history stays reachable.
    expect(within(screen.getByTestId('role-card-unassigned')).getByTestId('role-history-open')).toBeInTheDocument();
    expect(screen.getByTestId('role-readiness-no-targets')).toBeInTheDocument();
  });

  it('badges a retired role and shows no score for a role it cannot measure', () => {
    gapState.gap = {
      frameworkId: 'fw',
      current: roleGap('old-role'),
      targets: [roleGap('officer', { measurable: false, readiness: 0, required: 0, met: 0, outstanding: [] })],
      resolved: true,
    };
    renderSection();
    expect(within(screen.getByTestId('role-card-old-role')).getByText('skillProfile.retired')).toBeInTheDocument();
    const officer = screen.getByTestId('role-card-officer');
    expect(within(officer).getByTestId('role-card-officer-unmeasurable')).toBeInTheDocument();
    expect(within(officer).queryByText('0%')).not.toBeInTheDocument();
  });

  it('lists next steps for the first role with gaps and switches role on demand', () => {
    recommendation = {
      role: 'icu-nurse',
      frameworkId: 'fw',
      outstanding: ['b'],
      candidates: [
        { identifier: 'c1', name: 'Airway Basics', primaryCategory: 'Course', skills: ['b'], gapCovered: 1, alreadyHeld: 0, totalSkills: 1 },
      ],
    };
    renderSection();
    expect(screen.getByTestId('next-step-c1')).toHaveAttribute('href', '/collection/c1');
    expect(recommendFor).toHaveBeenLastCalledWith('fw', 'icu-nurse');
    fireEvent.click(screen.getByTestId('role-option-fw:officer'));
    expect(recommendFor).toHaveBeenLastCalledWith('fw', 'officer');
  });

  it("asks for next steps in a target's own framework", () => {
    recommendation = {
      role: 'dispenser',
      frameworkId: 'rx',
      outstanding: ['p'],
      candidates: [
        { identifier: 'c2', name: 'Dispensing 101', primaryCategory: 'Course', skills: ['p'], gapCovered: 1, alreadyHeld: 0, totalSkills: 1 },
      ],
    };
    gapState.gap!.targets = [roleGap('dispenser', { frameworkId: 'rx', outstanding: ['p'] })];
    renderSection();
    fireEvent.click(screen.getByTestId('role-option-rx:dispenser'));
    expect(recommendFor).toHaveBeenLastCalledWith('rx', 'dispenser');
  });

  it('renders nothing while loading, or with no roles and no framework to pick from', () => {
    gapState = { isLoading: true, isError: false };
    const { container, unmount } = renderSection();
    expect(container).toBeEmptyDOMElement();
    unmount();
    gapState = { gap: { frameworkId: '', targets: [], resolved: false }, isLoading: false, isError: false };
    const second = renderSection();
    expect(second.container).toBeEmptyDOMElement();
    second.unmount();
    // with a framework in the org, a learner with no roles yet can still pick a target
    orgFrameworks = [{ id: 'rx', name: 'Pharmacy' }];
    renderSection();
    expect(screen.getByTestId('add-target-role')).toBeInTheDocument();
  });

  it('keeps role cards in one scrolling row, with View all once they overflow it', () => {
    renderSection();
    expect(screen.queryByTestId('role-cards-toggle')).not.toBeInTheDocument();
    gapState.gap = {
      frameworkId: 'fw',
      current: roleGap('icu-nurse'),
      targets: [roleGap('officer'), roleGap('supervisor'), roleGap('old-role')],
      resolved: true,
    };
    renderSection();
    const rows = screen.getAllByTestId('role-cards');
    const row = rows[rows.length - 1]!;
    expect(row.className).toContain('overflow-x-auto');
    fireEvent.click(screen.getByTestId('role-cards-toggle'));
    expect(row.className).toContain('grid');
    expect(screen.getByTestId('role-cards-toggle')).toHaveTextContent('viewLess');
  });

  it('offers a retry when readiness cannot be read', () => {
    gapState = { isLoading: false, isError: true };
    renderSection();
    fireEvent.click(within(screen.getByTestId('role-readiness-error')).getByText('retry'));
    expect(refetch).toHaveBeenCalled();
  });

  // The page's names skip a framework the learner has no skills or paths in yet.
  it('names the role\'s skills from the role\'s own framework when the page cannot', () => {
    roleNames = { b: 'Use Flexbox' };
    renderSection();
    expect(screen.getAllByText('Use Flexbox').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Skill a').length).toBeGreaterThan(0);
  });
});

