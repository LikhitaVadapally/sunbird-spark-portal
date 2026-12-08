import { useCallback, useMemo } from 'react';
import { useSkillCatchUp } from './useSkillCatchUp';
import { useSkillFrameworks, useSkillLabels, useSkillProfile } from './useSkillProfile';
import { courseSkillCodes, derivePathSkillCodes, getFinishedCourseIds } from '@/services/learningPath/skillAggregation';
import {
  computePathSkills,
  computeRoleReadiness,
  type PathSkill,
  type PathSkillSummary,
  type RoleReadiness,
} from '@/services/learningPath/pathSkillStatus';
import { heldCodeSet } from '@/services/skill/mySkills';
import type { LearningPathModel } from '@/types/learningPathTypes';
import type { ViewerSummaryRecord } from '@/types/viewerServiceTypes';

export interface UsePathSkillsResult {
  summary: PathSkillSummary | undefined;
  /** Codes held from any source - the same "gained" set My Skills uses. */
  heldCodes: ReadonlySet<string>;
  /** State of one code on this path; undefined for a code outside the gained/pending sets. */
  stateOf: (code: string) => PathSkill | undefined;
  /** Display name for a leaf code, from the framework; de-slugs when no framework knows it. */
  name: (code: string) => string;
  /**
   * Readiness for the role this path is built for. Undefined unless the path declares a
   * `targetRole` AND that role requires at least one skill.
   */
  role?: { code: string; name: string } & RoleReadiness;
  isLoading: boolean;
}

/**
 * Skill progress for the path the learner is currently on, by the same rule as My Skills:
 * gained = in the skill profile (any source, any framework - codes are the key), pending = still
 * on a course here the learner has not finished.
 *
 * Not scoped to the path's framework: a skill earned from a standalone course or an external
 * certificate is held all the same, and My Skills counts it. The framework is used for names only.
 */
export function usePathSkills(
  model: LearningPathModel,
  summaryByCollectionId: Map<string, ViewerSummaryRecord>,
  pathSummary?: ViewerSummaryRecord
): UsePathSkillsResult {
  const { skills, frameworkIds, isLoading: profileLoading, refetch } = useSkillProfile({ fresh: true });
  const ids = useMemo(
    () => [...(model.competencyFramework ? [model.competencyFramework] : []), ...frameworkIds],
    [model.competencyFramework, frameworkIds]
  );
  const { labelOf, isLoading: labelsLoading } = useSkillLabels(ids);

  const heldCodes = useMemo(() => heldCodeSet(skills), [skills]);
  const finishedCourseIds = useMemo(
    () => getFinishedCourseIds(model, pathSummary, summaryByCollectionId),
    [model, pathSummary, summaryByCollectionId]
  );

  // The server awards a course's skills a little after it completes. While a finished course's skill
  // is missing from the profile, keep re-reading it for a short while so the page catches up by itself.
  const waitingFor = useMemo(() => {
    const codes = new Set<string>();
    model.levels.forEach((level) =>
      level.courses.forEach((course) => {
        if (finishedCourseIds.has(course.identifier)) courseSkillCodes(course, level).forEach((c) => codes.add(c));
      })
    );
    return [...codes].filter((code) => !heldCodes.has(code));
  }, [model, finishedCourseIds, heldCodes]);
  useSkillCatchUp(waitingFor, refetch);

  const summary = useMemo(() => {
    const result = computePathSkills(model, heldCodes, finishedCourseIds);
    return result.total === 0 ? undefined : result;
  }, [model, heldCodes, finishedCourseIds]);

  // The competency read (roles) only when the path names a role: a learner on a role-less path
  // never pays for it.
  const roleFrameworkIds = useMemo(
    () => (model.targetRole && model.competencyFramework ? [model.competencyFramework] : []),
    [model.targetRole, model.competencyFramework]
  );
  const { metas, isLoading: roleLoading } = useSkillFrameworks(roleFrameworkIds);
  const meta = model.competencyFramework ? metas[model.competencyFramework] : undefined;

  // Everything the path teaches - root, Levels and courses - not just the root tag.
  const taughtCodes = useMemo(() => derivePathSkillCodes(model, finishedCourseIds).taughtCodes, [model, finishedCourseIds]);

  const role = useMemo(() => {
    const code = model.targetRole;
    const readiness = code ? computeRoleReadiness(meta?.roles?.[code], heldCodes, taughtCodes) : undefined;
    if (!code || !readiness) return undefined;
    // The authored name wins; de-slug only for a role with no name on record.
    return { code, name: meta?.roleNames?.[code] ?? labelOf(code, model.competencyFramework).name, ...readiness };
  }, [model.targetRole, taughtCodes, model.competencyFramework, meta, heldCodes, labelOf]);

  const stateOf = useCallback((code: string) => summary?.skills.find((s) => s.code === code), [summary]);
  const name = useCallback(
    (code: string) => labelOf(code, model.competencyFramework).name,
    [labelOf, model.competencyFramework]
  );

  return { summary, heldCodes, stateOf, name, role, isLoading: profileLoading || labelsLoading || roleLoading };
}
