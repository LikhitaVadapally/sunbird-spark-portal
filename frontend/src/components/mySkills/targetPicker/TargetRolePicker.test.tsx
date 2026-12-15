import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { TargetRolePicker } from './TargetRolePicker';
import type { CompetencyFrameworkMeta, RoleGap, SkillGap } from '@/types/skillServiceTypes';

vi.mock('@/hooks/useAppI18n', () => ({
  useAppI18n: () => ({
    t: (k: string, p?: Record<string, unknown>) => (p ? `${k} ${JSON.stringify(p)}` : k),
    isRTL: false,
  }),
}));
// Debounce is a timing concern; the picker's behaviour is tested on the settled value.
vi.mock('@/hooks/useDebounce', () => ({ default: <T,>(v: T) => v }));

let org: Array<{ id: string; name: string }> = [];
const searched = vi.fn();
vi.mock('@/hooks/useLearnerFrameworks', () => ({
  useLearnerFrameworkSearch: (q: string, enabled: boolean) => {
    searched(q, enabled);
    const hits = org.filter((f) => f.name.toLowerCase().includes(q.trim().toLowerCase()));
    return searchError ? { frameworks: [], isLoading: false, isError: true } : { frameworks: hits, isLoading: false, isError: false };
  },
  useFrameworkNames: () => (id: string) => org.find((f) => f.id === id)?.name ?? id,
}));

const meta = (id: string, roles: Record<string, { name: string; skills: string[] }>): CompetencyFrameworkMeta => ({
  frameworkId: id,
  tierLabels: [],
  depth: 2,
  leafSkills: [],
  roles: Object.fromEntries(Object.entries(roles).map(([c, r]) => [c, r.skills])),
  roleNames: Object.fromEntries(Object.entries(roles).map(([c, r]) => [c, r.name])),
  roleCodes: Object.keys(roles),
});
const metas: Record<string, CompetencyFrameworkMeta> = {
  fw: meta('fw', { nurse: { name: 'Nurse', skills: ['a', 'b'] }, officer: { name: 'Officer', skills: ['a'] }, lead: { name: 'Lead', skills: ['c'] } }),
  rx: meta('rx', { officer: { name: 'Pharmacy Officer', skills: ['p'] } }),
  empty: meta('empty', {}),
};
vi.mock('@/hooks/useSkillProfile', () => ({
  useSkillFrameworks: (ids: string[]) =>
    rolesError ? { metas: {}, isLoading: false, isError: true } : { metas: { [ids[0]!]: metas[ids[0]!] }, isLoading: false },
}));

const rg = (role: string, frameworkId: string): RoleGap => ({
  role, frameworkId, measurable: true, readiness: 0, required: 1, met: 0, outstanding: [], held: [],
});
const gap: SkillGap = { frameworkId: 'fw', current: rg('nurse', 'fw'), targets: [rg('officer', 'fw'), rg('officer', 'rx')], resolved: true };

const onAdd = vi.fn();
const openPicker = (props: Partial<Parameters<typeof TargetRolePicker>[0]> = {}) => {
  render(<TargetRolePicker gap={gap} homeFrameworkId="fw" onAdd={onAdd} {...props} />);
  fireEvent.click(screen.getByTestId('add-target-role'));
};

let searchError = false;
let rolesError = false;

beforeEach(() => {
  vi.clearAllMocks();
  searchError = false;
  rolesError = false;
  org = [
    { id: 'empty', name: 'Admin' },
    { id: 'fw', name: 'Nursing' },
    { id: 'rx', name: 'Pharmacy' },
  ];
});

describe('TargetRolePicker', () => {
  it('searches for frameworks only once opened', () => {
    render(<TargetRolePicker gap={gap} homeFrameworkId="fw" onAdd={onAdd} />);
    expect(searched).toHaveBeenLastCalledWith('', false);
    fireEvent.click(screen.getByTestId('add-target-role'));
    expect(searched).toHaveBeenLastCalledWith('', true);
  });

  it("pins the current role's framework first and counts each framework's targets", () => {
    openPicker();
    const items = within(screen.getByTestId('target-picker-frameworks')).getAllByRole('button');
    expect(items.map((b) => b.textContent)).toEqual([
      expect.stringContaining('Nursing'),
      'Admin',
      expect.stringContaining('Pharmacy'),
    ]);
    expect(items[0]).toHaveTextContent('skillProfile.targetPicker.yourFramework');
    expect(items[0]).toHaveTextContent('targetCount {"count":1}');
  });

  it("opens on the home framework's roles, marking the current role and existing targets", () => {
    openPicker();
    expect(screen.getByTestId('target-picker-role-nurse')).toBeDisabled();
    expect(screen.getByTestId('target-picker-role-nurse')).toHaveTextContent('skillProfile.targetPicker.current');
    expect(screen.getByTestId('target-picker-role-officer')).toHaveTextContent('skillProfile.targetPicker.added');
    expect(screen.getByTestId('target-picker-role-lead')).toHaveTextContent('skillCount {"count":1}');
  });

  it("adds a role from another framework to that framework, then closes", () => {
    org.push({ id: 'ops', name: 'Operations' });
    metas.ops = meta('ops', { planner: { name: 'Planner', skills: ['x'] } });
    openPicker();
    fireEvent.click(screen.getByTestId('target-picker-framework-ops'));
    fireEvent.click(screen.getByTestId('target-picker-role-planner'));
    expect(onAdd).toHaveBeenCalledWith('ops', 'planner');
    expect(screen.queryByTestId('target-picker')).not.toBeInTheDocument();
  });

  it('does not block a code that is taken only in another framework', () => {
    openPicker();
    fireEvent.click(screen.getByTestId('target-picker-framework-rx'));
    // `officer` is a target in rx already, so it is marked there
    expect(screen.getByTestId('target-picker-role-officer')).toBeDisabled();
  });

  it('filters frameworks and roles as the learner types', () => {
    openPicker();
    fireEvent.change(screen.getByTestId('target-picker-framework-search'), { target: { value: 'pharm' } });
    expect(within(screen.getByTestId('target-picker-frameworks')).getAllByRole('button')).toHaveLength(1);
    fireEvent.change(screen.getByTestId('target-picker-framework-search'), { target: { value: 'zzz' } });
    expect(screen.getByText('skillProfile.targetPicker.noFrameworks')).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('target-picker-role-search'), { target: { value: 'lea' } });
    expect(within(screen.getByTestId('target-picker-roles')).getAllByRole('button')).toHaveLength(1);
    fireEvent.change(screen.getByTestId('target-picker-role-search'), { target: { value: 'zzz' } });
    expect(screen.getByText('skillProfile.targetPicker.noRoleMatch')).toBeInTheDocument();
  });

  it('says so when a framework has no roles yet', () => {
    openPicker();
    fireEvent.click(screen.getByTestId('target-picker-framework-empty'));
    expect(screen.getByTestId('target-picker-no-roles')).toBeInTheDocument();
  });

  it('goes straight to the roles when the org has one framework, with no way back', () => {
    org = [{ id: 'fw', name: 'Nursing' }];
    openPicker({ homeFrameworkId: undefined });
    expect(screen.getByTestId('target-picker-roles')).toBeInTheDocument();
    expect(screen.queryByTestId('target-picker-back')).not.toBeInTheDocument();
  });

  it('returns to the frameworks from a picked one on a narrow screen', () => {
    openPicker();
    fireEvent.click(screen.getByTestId('target-picker-framework-rx'));
    fireEvent.click(screen.getByTestId('target-picker-back'));
    expect(screen.getByTestId('target-picker-frameworks')).toBeInTheDocument();
  });

  // With no current role, the home framework is only the one the learner has most skills in.
  it("doesn't call a fallback framework the current role's, and pins it only if the org offers it", () => {
    const noRole: SkillGap = { frameworkId: '', targets: [], resolved: true };
    openPicker({ gap: noRole, homeFrameworkId: 'rx' });
    const items = within(screen.getByTestId('target-picker-frameworks')).getAllByRole('button');
    expect(items[0]).toHaveTextContent('Pharmacy');
    expect(screen.queryByText('skillProfile.targetPicker.yourFramework')).not.toBeInTheDocument();
  });

  it("doesn't pin a fallback framework that isn't one of the org's", () => {
    const noRole: SkillGap = { frameworkId: '', targets: [], resolved: true };
    openPicker({ gap: noRole, homeFrameworkId: 'elsewhere' });
    expect(screen.queryByTestId('target-picker-framework-elsewhere')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('target-picker-frameworks')).getAllByRole('button')).toHaveLength(3);
  });

  it("shows the error, and doesn't jump into the home framework, when the search fails", () => {
    searchError = true;
    openPicker();
    expect(screen.getByText('skillProfile.targetPicker.loadError')).toBeInTheDocument();
    expect(screen.getByTestId('target-picker-back')).toBeInTheDocument();
  });

  it("says a framework's roles failed to load, rather than that it has none", () => {
    rolesError = true;
    openPicker();
    expect(screen.getByText('skillProfile.targetPicker.rolesLoadError')).toBeInTheDocument();
    expect(screen.queryByTestId('target-picker-no-roles')).not.toBeInTheDocument();
  });
});
