import { describe, expect, it } from 'vitest';
import { actorOf, buildRoleTimeline, historyEntries, tenureLength } from './roleHistory';
import type { RoleHistoryEntryWire } from '@/types/skillServiceTypes';

const LEARNER = 'b1b3348b-33da-4778-872e-6ada605648ab';
const ADMIN = '80d1e027-7ab1-4004-b66c-fd3e661278e8';
const FW = 'frontend_skills_v2';

/** Aiman's sample response from lern (newest first). */
const SAMPLE: RoleHistoryEntryWire[] = [
  { frameworkId: FW, changedBy: ADMIN, assignedRole: 'frontend-quality-engineer', targetRoles: ['frontend-developer', 'react-developer'], source: 'HRMS', changedOn: '2026-12-09T09:59:35.323+00:00' },
  { frameworkId: FW, changedBy: LEARNER, assignedRole: 'frontend-quality-engineer', targetRoles: ['frontend-developer', 'react-developer'], source: 'SELF', changedOn: '2026-12-09T09:59:34.144+00:00' },
  { frameworkId: FW, changedBy: LEARNER, assignedRole: 'frontend-quality-engineer', targetRoles: ['react-developer'], source: 'SELF', changedOn: '2026-12-09T09:59:31.773+00:00' },
];

const at = (iso: string) => Date.parse(iso);
const row = (on: string, assignedRole: string | null, targetRoles: string[], source = 'HRMS', changedBy: string | null = ADMIN, frameworkId = FW): RoleHistoryEntryWire => ({
  frameworkId,
  assignedRole,
  targetRoles,
  source,
  changedBy,
  changedOn: on,
});

describe('buildRoleTimeline', () => {
  it('collapses repeated snapshots of the same role into one tenure', () => {
    const { tenures, frameworkIds } = buildRoleTimeline(SAMPLE);
    expect(tenures).toHaveLength(1);
    expect(tenures[0]).toMatchObject({ role: 'frontend-quality-engineer', frameworkId: FW });
    expect(tenures[0]?.to).toBeUndefined();
    expect(frameworkIds).toEqual([FW]);
  });

  it('marks a role first seen on a learner row as held before history began', () => {
    const [tenure] = buildRoleTimeline(SAMPLE).tenures;
    expect(tenure?.heldBeforeHistory).toBe(true);
    expect(tenure?.by).toEqual({ kind: 'unknown' });
    expect(tenure?.from).toBe(at('2026-12-09T09:59:31.773+00:00'));
  });

  it('reads goal changes as added/removed, newest first', () => {
    const { goals } = buildRoleTimeline(SAMPLE);
    expect(goals.map((g) => [g.role, g.change])).toEqual([
      ['frontend-developer', 'added'],
      ['react-developer', 'added'],
    ]);
    expect(goals[0]?.by).toEqual({ kind: 'learner' });
  });

  it('starts a new tenure when the assigned role changes and closes the previous one', () => {
    const { tenures } = buildRoleTimeline([
      row('2026-12-01T00:00:00Z', 'senior-qa', []),
      row('2026-10-01T00:00:00Z', 'junior-qa', []),
    ]);
    expect(tenures.map((t) => [t.role, t.from, t.to])).toEqual([
      ['senior-qa', at('2026-12-01T00:00:00Z'), undefined],
      ['junior-qa', at('2026-10-01T00:00:00Z'), at('2026-12-01T00:00:00Z')],
    ]);
    expect(tenures[1]).toMatchObject({ heldBeforeHistory: false, by: { kind: 'admin', userId: ADMIN } });
  });

  it('ends a tenure without a new one when the role is cleared', () => {
    const { tenures } = buildRoleTimeline([
      row('2026-11-01T00:00:00Z', null, []),
      row('2026-10-01T00:00:00Z', 'junior-qa', []),
    ]);
    expect(tenures).toHaveLength(1);
    expect(tenures[0]?.to).toBe(at('2026-11-01T00:00:00Z'));
  });

  it('keeps the current role when a goal changes in another framework', () => {
    const { tenures, goals, frameworkIds } = buildRoleTimeline([
      row('2026-11-01T00:00:00Z', null, ['architect'], 'SELF', LEARNER, 'fw_b'),
      row('2026-10-01T00:00:00Z', 'qa', ['lead'], 'HRMS', ADMIN, 'fw_a'),
    ]);
    expect(tenures).toHaveLength(1);
    expect(tenures[0]).toMatchObject({ frameworkId: 'fw_a', role: 'qa' });
    expect(tenures[0]?.to).toBeUndefined();
    expect(goals.map((g) => [g.frameworkId, g.role, g.change])).toEqual([
      ['fw_b', 'architect', 'added'],
      ['fw_a', 'lead', 'added'],
    ]);
    expect(frameworkIds.sort()).toEqual(['fw_a', 'fw_b']);
  });

  it('follows the current role into another framework, keeping each framework\'s goals', () => {
    // lern writes a move as: set in the new framework, then cleared in the old (targets kept).
    const { tenures, goals } = buildRoleTimeline([
      row('2026-11-01T00:00:00.002Z', null, ['lead'], 'HRMS', ADMIN, 'fw_a'),
      row('2026-11-01T00:00:00.001Z', 'architect', [], 'HRMS', ADMIN, 'fw_b'),
      row('2026-10-01T00:00:00Z', 'qa', ['lead'], 'HRMS', ADMIN, 'fw_a'),
    ]);
    expect(tenures.map((t) => [t.frameworkId, t.role, t.to])).toEqual([
      ['fw_b', 'architect', undefined],
      ['fw_a', 'qa', at('2026-11-01T00:00:00.001Z')],
    ]);
    // the old framework's goal stays; nothing is "removed"
    expect(goals.map((g) => [g.frameworkId, g.role, g.change])).toEqual([['fw_a', 'lead', 'added']]);
  });

  it('skips rows without a valid date and handles an empty history', () => {
    expect(buildRoleTimeline([{ assignedRole: 'x', changedOn: 'nope' }])).toEqual({ tenures: [], goals: [], frameworkIds: [] });
    expect(buildRoleTimeline([])).toEqual({ tenures: [], goals: [], frameworkIds: [] });
  });

  it('accepts rows given in any order', () => {
    const shuffled = [SAMPLE[2], SAMPLE[0], SAMPLE[1]] as RoleHistoryEntryWire[];
    expect(buildRoleTimeline(shuffled)).toEqual(buildRoleTimeline(SAMPLE));
  });
});

describe('actorOf', () => {
  it('maps source and changedBy to who made the change', () => {
    expect(actorOf('SELF', LEARNER)).toEqual({ kind: 'learner' });
    expect(actorOf('HRMS', ADMIN)).toEqual({ kind: 'admin', userId: ADMIN });
    expect(actorOf('HRMS', null)).toEqual({ kind: 'hrSystem' });
    expect(actorOf(undefined, undefined)).toEqual({ kind: 'unknown' });
  });
});

describe('historyEntries', () => {
  it('reads the list with or without the result envelope', () => {
    expect(historyEntries({ history: SAMPLE })).toBe(SAMPLE);
    expect(historyEntries({ result: { history: SAMPLE } })).toBe(SAMPLE);
    expect(historyEntries(undefined)).toEqual([]);
  });
});

describe('tenureLength', () => {
  const day = 86_400_000;
  it('counts days under a month, then years and months', () => {
    expect(tenureLength(0, 0)).toEqual({ days: 1, years: 0, months: 0 });
    expect(tenureLength(0, 10 * day)).toEqual({ days: 10, years: 0, months: 0 });
    expect(tenureLength(0, 92 * day)).toEqual({ days: 0, years: 0, months: 3 });
    expect(tenureLength(0, 457 * day)).toEqual({ days: 0, years: 1, months: 3 });
  });
});
