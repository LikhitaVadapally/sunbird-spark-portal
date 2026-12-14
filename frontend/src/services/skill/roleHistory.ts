import type { RoleHistoryEntryWire, RoleHistoryResponse } from '@/types/skillServiceTypes';

/**
 * Turns lern's role history into what a person reads: the roles a learner held, each with its
 * dates, and the goals (target roles) they added or dropped.
 *
 * `user_role` has ONE ROW PER FRAMEWORK (lern `2a2206e`): each holds that framework's targets, and
 * at most one row holds the learner's single current role. A history row is a snapshot of one
 * framework's row after a write - so a row with no `assignedRole` says only that THIS framework
 * holds no current role, not that the learner has none. Moving the current role to another
 * framework writes two rows: set in the new framework, then cleared in the old.
 *
 * So the state is rebuilt per framework, row by row, and a tenure starts only where the learner's
 * current role (or its framework) actually changes. Goals are diffed within each framework.
 */

/** Who made a change, as far as the UI may say. */
export type RoleChangeActor =
  /** The learner, through their own `role/update`. */
  | { kind: 'learner' }
  /** An admin's `role/assign`; `userId` is the admin. */
  | { kind: 'admin'; userId: string }
  /** A `/private` HR feed: no person behind it. */
  | { kind: 'hrSystem' }
  | { kind: 'unknown' };

export interface RoleTenure {
  frameworkId: string;
  role: string;
  /** Epoch ms of the change that gave the learner this role. */
  from: number;
  /** Epoch ms it ended; undefined while it is the learner's role. */
  to?: number;
  /**
   * The role was already held when history began: the first row is the learner's own target
   * change, which cannot set an assigned role. `from` is then only "held by" that date.
   */
  heldBeforeHistory: boolean;
  by: RoleChangeActor;
}

export interface GoalChange {
  frameworkId: string;
  role: string;
  change: 'added' | 'removed';
  on: number;
  by: RoleChangeActor;
}

export interface RoleTimeline {
  /** Newest first; the first one has no `to` when the learner holds a role now. */
  tenures: RoleTenure[];
  /** Newest first. */
  goals: GoalChange[];
  /** Every framework a role belongs to, for loading role names. */
  frameworkIds: string[];
}

export const SOURCE = { self: 'SELF', hrms: 'HRMS' } as const;

interface Entry {
  frameworkId: string;
  assignedRole: string;
  targetRoles: string[];
  by: RoleChangeActor;
  on: number;
}

export function actorOf(source: string | null | undefined, changedBy: string | null | undefined): RoleChangeActor {
  if ((source ?? '').toUpperCase() === SOURCE.self) return { kind: 'learner' };
  // lern stamps the admin on `role/assign` but files it under HRMS; a bare HRMS row is the feed.
  if (changedBy) return { kind: 'admin', userId: changedBy };
  if ((source ?? '').toUpperCase() === SOURCE.hrms) return { kind: 'hrSystem' };
  return { kind: 'unknown' };
}

function toEntry(w: RoleHistoryEntryWire): Entry | undefined {
  const on = w.changedOn ? Date.parse(w.changedOn) : Number.NaN;
  if (Number.isNaN(on)) return undefined;
  return {
    frameworkId: w.frameworkId ?? '',
    assignedRole: w.assignedRole ?? '',
    targetRoles: [...new Set((w.targetRoles ?? []).filter(Boolean))],
    by: actorOf(w.source, w.changedBy),
    on,
  };
}

/** The history list, whether or not the adapter already stripped `result`. */
export function historyEntries(body: RoleHistoryResponse | undefined | null): RoleHistoryEntryWire[] {
  return body?.history ?? body?.result?.history ?? [];
}

export function buildRoleTimeline(history: RoleHistoryEntryWire[]): RoleTimeline {
  // Oldest first. Ties keep the service's order reversed, i.e. the order they were written.
  const entries = history
    .map(toEntry)
    .filter((e): e is Entry => Boolean(e))
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.on - b.e.on || b.i - a.i)
    .map(({ e }) => e);

  /** Each framework's row as last written, plus when its current role was set. */
  const rows = new Map<string, { assignedRole: string; assignedAt: number; targetRoles: string[] }>();
  const tenures: RoleTenure[] = [];
  const goals: GoalChange[] = [];
  let open: RoleTenure | undefined;

  entries.forEach((e) => {
    const before = rows.get(e.frameworkId);
    const assignedAt = e.assignedRole && e.assignedRole === before?.assignedRole ? before.assignedAt : e.on;
    rows.set(e.frameworkId, { assignedRole: e.assignedRole, assignedAt, targetRoles: e.targetRoles });

    // The learner's current role is the most recently set one; during a move the old framework
    // still holds it for a moment, until its clearing row arrives.
    let current: { frameworkId: string; role: string } | undefined;
    let latest = -Infinity;
    rows.forEach((r, frameworkId) => {
      if (r.assignedRole && r.assignedAt > latest) {
        latest = r.assignedAt;
        current = { frameworkId, role: r.assignedRole };
      }
    });

    const changed = current?.frameworkId !== open?.frameworkId || current?.role !== open?.role;
    if (changed) {
      if (open) open.to = e.on;
      open = undefined;
      if (current) {
        // A learner's own write cannot set a current role, so one first seen on it predates history.
        const learnerRow = e.by.kind === 'learner';
        open = {
          frameworkId: current.frameworkId,
          role: current.role,
          from: e.on,
          heldBeforeHistory: learnerRow,
          by: learnerRow ? { kind: 'unknown' } : e.by,
        };
        tenures.push(open);
      }
    }

    const prior = before?.targetRoles ?? [];
    prior
      .filter((r) => !e.targetRoles.includes(r))
      .forEach((role) => goals.push({ frameworkId: e.frameworkId, role, change: 'removed', on: e.on, by: e.by }));
    e.targetRoles
      .filter((r) => !prior.includes(r))
      .forEach((role) => goals.push({ frameworkId: e.frameworkId, role, change: 'added', on: e.on, by: e.by }));
  });

  const frameworkIds = [...new Set(entries.map((e) => e.frameworkId).filter(Boolean))];
  // Built oldest first; shown newest first.
  tenures.reverse();
  goals.reverse();
  return { tenures, goals, frameworkIds };
}

/**
 * How long a role was held, LinkedIn-style: days under a month, else years and months
 * ("1 yr 3 mos"). Always at least one day.
 */
export function tenureLength(from: number, to: number): { days: number; years: number; months: number } {
  const days = Math.max(1, Math.round((to - from) / 86_400_000));
  if (days < 31) return { days, years: 0, months: 0 };
  const total = Math.max(1, Math.round(days / 30.44));
  return { days: 0, years: Math.floor(total / 12), months: total % 12 };
}
