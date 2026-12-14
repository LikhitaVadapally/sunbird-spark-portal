import type { CompetencyFrameworkMeta, HeldSkill, RoleGap, SkillGap } from '../../types/skillServiceTypes';

export type RoleKind = 'assigned' | 'target';

/** One readiness card: the gap plus what the gap response itself does not carry. */
export interface RoleCard {
  code: string;
  /** The role's own framework. Targets can come from any framework, and codes can repeat across them. */
  frameworkId: string;
  /** The framework's display name; its id until the name is known. */
  frameworkName: string;
  kind: RoleKind;
  gap: RoleGap;
  /** Authored display name; the code when the framework names no such role. */
  name: string;
  /** Still measured, but no longer offered: `role/list` names it yet lists it under no live role. */
  retired: boolean;
}

/** Identifies a role across frameworks: the same code can exist in two of them. */
export const roleKey = (frameworkId: string, code: string) => `${frameworkId}:${code}`;

/** Every framework the learner's current role and targets belong to, current role's first. */
export function gapFrameworkIds(gap: SkillGap | undefined): string[] {
  if (!gap) return [];
  const ids = [...(gap.current ? [gap.current.frameworkId] : []), ...gap.targets.map((t) => t.frameworkId)];
  return [...new Set(ids.filter(Boolean))];
}

/**
 * The framework to open the target picker on, and to fall back to for a learner with no roles.
 *
 * `gap/read` reports the current role's framework. A learner with no roles yet has none, so fall
 * back to the framework they hold the most skills in - the one most likely to describe their
 * work. Ties break on id so the choice is stable across renders.
 */
export function pickRoleFramework(gapFrameworkId: string, held: HeldSkill[]): string | undefined {
  if (gapFrameworkId) return gapFrameworkId;
  const counts = new Map<string, number>();
  held.forEach((s) => {
    if (s.frameworkId) counts.set(s.frameworkId, (counts.get(s.frameworkId) ?? 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
}

/**
 * `role/list` lists only live roles under `roles` but names retired ones too, so a code with a
 * name and no live entry is retired. Without the meta nothing can be told, so nothing is flagged.
 */
function isRetired(code: string, meta: CompetencyFrameworkMeta | undefined): boolean {
  if (!meta) return false;
  return !(code in meta.roles) && code in meta.roleNames;
}

/**
 * Assigned role first, then targets: those in the current role's framework first, then by
 * framework name, then by role name - so many targets across many frameworks read as groups.
 */
export function buildRoleCards(
  gap: SkillGap | undefined,
  metas: Record<string, CompetencyFrameworkMeta | undefined>,
  frameworkName: (frameworkId: string) => string = (id) => id
): RoleCard[] {
  if (!gap) return [];
  const card = (g: RoleGap, kind: RoleKind): RoleCard => {
    const meta = metas[g.frameworkId];
    return {
      code: g.role,
      frameworkId: g.frameworkId,
      frameworkName: frameworkName(g.frameworkId),
      kind,
      gap: g,
      name: meta?.roleNames[g.role] ?? g.role,
      retired: isRetired(g.role, meta),
    };
  };
  const home = gap.current?.frameworkId;
  const targets = gap.targets
    .map((g) => card(g, 'target'))
    .sort(
      (a, b) =>
        Number(b.frameworkId === home) - Number(a.frameworkId === home) ||
        a.frameworkName.localeCompare(b.frameworkName) ||
        a.name.localeCompare(b.name)
    );
  return [...(gap.current ? [card(gap.current, 'assigned')] : []), ...targets];
}

/** Role codes the learner already holds or targets in one framework. */
export function takenRoles(gap: SkillGap | undefined, frameworkId: string): Set<string> {
  const inFramework = [...(gap?.current ? [gap.current] : []), ...(gap?.targets ?? [])].filter(
    (g) => g.frameworkId === frameworkId
  );
  return new Set(inFramework.map((g) => g.role));
}

/** Live roles of one framework the learner can still aim at: not their current role, not already a target. */
export function addableRoles(
  meta: CompetencyFrameworkMeta | undefined,
  gap: SkillGap | undefined,
  frameworkId: string
): string[] {
  const taken = takenRoles(gap, frameworkId);
  return (meta?.roleCodes ?? []).filter((code) => !taken.has(code));
}

/** How many targets the learner has in each framework. */
export function targetCounts(gap: SkillGap | undefined): Record<string, number> {
  const counts: Record<string, number> = {};
  (gap?.targets ?? []).forEach((t) => {
    counts[t.frameworkId] = (counts[t.frameworkId] ?? 0) + 1;
  });
  return counts;
}

export interface TargetChange {
  frameworkId: string;
  add?: string;
  remove?: string;
}

/**
 * One framework's full target list after one change. `role/update` REPLACES that framework's
 * stored set, so every save carries exactly the targets the learner keeps THERE - sending another
 * framework's targets would copy them in, and sending only the changed one would drop the rest.
 */
export function nextTargets(gap: SkillGap | undefined, change: TargetChange): string[] {
  const kept = (gap?.targets ?? [])
    .filter((t) => t.frameworkId === change.frameworkId)
    .map((t) => t.role)
    .filter((code) => code !== change.remove);
  return change.add && !kept.includes(change.add) ? [...kept, change.add] : kept;
}
