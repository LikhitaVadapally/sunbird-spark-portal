import { describe, it, expect } from 'vitest';
import {
  addableRoles,
  buildRoleCards,
  gapFrameworkIds,
  nextTargets,
  pickRoleFramework,
  roleKey,
  targetCounts,
} from './roleReadiness';
import type { CompetencyFrameworkMeta, HeldSkill, RoleGap, SkillGap } from '../../types/skillServiceTypes';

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

const gap = (over: Partial<SkillGap> = {}): SkillGap => ({
  frameworkId: 'fw',
  current: roleGap('icu-nurse'),
  targets: [roleGap('officer')],
  resolved: true,
  ...over,
});

const meta: CompetencyFrameworkMeta = {
  frameworkId: 'fw',
  tierLabels: [],
  depth: 3,
  leafSkills: ['a', 'b'],
  // `old-role` is retired: named, but absent from the live map.
  roles: { 'icu-nurse': ['a', 'b'], officer: ['a'], supervisor: ['b'] },
  roleNames: { 'icu-nurse': 'ICU Nurse', officer: 'Nursing Officer', supervisor: 'Supervisor', 'old-role': 'Old' },
  roleCodes: ['icu-nurse', 'officer', 'supervisor'],
};
const pharmacy: CompetencyFrameworkMeta = {
  ...meta,
  frameworkId: 'rx',
  roles: { officer: ['p'], dispenser: ['p'] },
  roleNames: { officer: 'Pharmacy Officer', dispenser: 'Dispenser' },
  roleCodes: ['officer', 'dispenser'],
};
const metas = { fw: meta, rx: pharmacy };
const names: Record<string, string> = { fw: 'Nursing', rx: 'Pharmacy', zz: 'Admin' };
const frameworkName = (id: string) => names[id] ?? id;

const held = (frameworkId: string): HeldSkill => ({ skillId: 'x', frameworkId, sourceType: 'COURSE', evidence: [] });

describe('pickRoleFramework', () => {
  it('uses the framework the learner roles are stored under', () => {
    expect(pickRoleFramework('fw', [held('other')])).toBe('fw');
  });

  it('falls back to the framework with the most held skills', () => {
    expect(pickRoleFramework('', [held('a'), held('b'), held('b')])).toBe('b');
  });

  it('breaks ties on id and returns undefined with no skills', () => {
    expect(pickRoleFramework('', [held('z'), held('a')])).toBe('a');
    expect(pickRoleFramework('', [])).toBeUndefined();
  });
});

describe('gapFrameworkIds', () => {
  it("lists every framework in use, the current role's first, once each", () => {
    const g = gap({ current: roleGap('icu-nurse', { frameworkId: 'rx' }), targets: [roleGap('a'), roleGap('b', { frameworkId: 'rx' })] });
    expect(gapFrameworkIds(g)).toEqual(['rx', 'fw']);
    expect(gapFrameworkIds(undefined)).toEqual([]);
  });
});

describe('buildRoleCards', () => {
  it('puts the assigned role first and names each role from its own framework', () => {
    const cards = buildRoleCards(gap({ targets: [roleGap('officer'), roleGap('officer', { frameworkId: 'rx' })] }), metas, frameworkName);
    expect(cards.map((c) => [c.code, c.frameworkId, c.kind, c.name, c.frameworkName])).toEqual([
      ['icu-nurse', 'fw', 'assigned', 'ICU Nurse', 'Nursing'],
      ['officer', 'fw', 'target', 'Nursing Officer', 'Nursing'],
      ['officer', 'rx', 'target', 'Pharmacy Officer', 'Pharmacy'],
    ]);
  });

  it("sorts targets: the current role's framework first, then framework name, then role name", () => {
    const g = gap({
      targets: [
        roleGap('dispenser', { frameworkId: 'rx' }),
        roleGap('x', { frameworkId: 'zz' }),
        roleGap('supervisor'),
        roleGap('officer'),
      ],
    });
    expect(buildRoleCards(g, metas, frameworkName).slice(1).map((c) => roleKey(c.frameworkId, c.code))).toEqual([
      'fw:officer',
      'fw:supervisor',
      'zz:x',
      'rx:dispenser',
    ]);
  });

  it('flags a retired role and falls back to the code for an unknown one', () => {
    const cards = buildRoleCards(gap({ current: roleGap('old-role'), targets: [roleGap('mystery')] }), metas);
    expect(cards[0]).toMatchObject({ retired: true, name: 'Old', frameworkName: 'fw' });
    expect(cards[1]).toMatchObject({ retired: false, name: 'mystery' });
  });

  it('flags nothing before the framework loads, and is empty without a gap', () => {
    expect(buildRoleCards(gap({ current: roleGap('old-role') }), {})[0]!.retired).toBe(false);
    expect(buildRoleCards(undefined, metas)).toEqual([]);
  });
});

describe('addableRoles', () => {
  it('offers live roles of that framework that are neither assigned nor targeted there', () => {
    expect(addableRoles(meta, gap(), 'fw')).toEqual(['supervisor']);
    // the same code taken in another framework does not block it here
    expect(addableRoles(pharmacy, gap(), 'rx')).toEqual(['officer', 'dispenser']);
  });

  it('offers every live role to a learner with no roles, and nothing without a framework', () => {
    expect(addableRoles(meta, undefined, 'fw')).toEqual(meta.roleCodes);
    expect(addableRoles(undefined, gap(), 'fw')).toEqual([]);
  });
});

describe('targetCounts', () => {
  it('counts targets per framework', () => {
    expect(targetCounts(gap({ targets: [roleGap('a'), roleGap('b'), roleGap('c', { frameworkId: 'rx' })] }))).toEqual({ fw: 2, rx: 1 });
    expect(targetCounts(undefined)).toEqual({});
  });
});

describe('nextTargets', () => {
  const mixed = gap({ targets: [roleGap('officer'), roleGap('supervisor'), roleGap('dispenser', { frameworkId: 'rx' })] });

  it("keeps that framework's targets when adding one, and never another framework's", () => {
    expect(nextTargets(mixed, { frameworkId: 'fw', add: 'lead' })).toEqual(['officer', 'supervisor', 'lead']);
    expect(nextTargets(mixed, { frameworkId: 'rx', add: 'officer' })).toEqual(['dispenser', 'officer']);
  });

  it('removes only the one target, from its own framework', () => {
    expect(nextTargets(mixed, { frameworkId: 'fw', remove: 'officer' })).toEqual(['supervisor']);
    expect(nextTargets(mixed, { frameworkId: 'rx', remove: 'dispenser' })).toEqual([]);
  });

  it('does not duplicate a target and works with no gap yet', () => {
    expect(nextTargets(gap(), { frameworkId: 'fw', add: 'officer' })).toEqual(['officer']);
    expect(nextTargets(undefined, { frameworkId: 'fw', add: 'officer' })).toEqual(['officer']);
  });
});
