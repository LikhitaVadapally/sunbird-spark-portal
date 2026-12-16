import type { HierarchyContentNode } from '../../types/collectionTypes';
import type { MySkillEntry, SkillPathRef } from './mySkills';
import type { SkillEvidence } from '../../types/skillServiceTypes';

/** What an evidence `sourceId` points at: its name, and the enrolled path it sits in, if any. */
export interface EvidenceSource {
  name?: string;
  path?: SkillPathRef;
  /** The path itself or one of its levels - a wrapper around courses, not something learned. */
  isContainer?: boolean;
}

/**
 * Every node of one path's hierarchy -> its name and that path.
 *
 * An assessment inside a path is never enrolled in directly, so the path's hierarchy is the only
 * place its name is known. A node seen twice is walked once, which also guards a cyclic hierarchy.
 * The root and its direct children (the levels, as `parseLearningPath` reads them) are containers.
 */
export function indexPathNodes(root: HierarchyContentNode, path: SkillPathRef): Map<string, EvidenceSource> {
  const index = new Map<string, EvidenceSource>();
  const walk = (node: HierarchyContentNode, depth: number) => {
    if (!node.identifier || index.has(node.identifier)) return;
    index.set(node.identifier, {
      ...(node.name ? { name: node.name } : {}),
      path,
      ...(depth <= 1 ? { isContainer: true } : {}),
    });
    (node.children ?? []).forEach((child) => walk(child, depth + 1));
  };
  walk(root, 0);
  return index;
}

/**
 * Names each evidence row's source and the path it was earned in, from `sources` (source id ->
 * source). `paths` is left whole - counts such as "most reinforced" need every path that teaches
 * the skill; `alsoTaughtIn` drops the earned-in one for display.
 */
export function withEvidenceSources(
  entries: MySkillEntry[],
  sources: ReadonlyMap<string, EvidenceSource>
): MySkillEntry[] {
  if (sources.size === 0) return entries;
  return entries.map((entry) => {
    const evidence = entry.evidence.map((e) => {
      const source = sources.get(e.sourceId);
      if (!source) return e;
      return {
        ...e,
        ...(source.name ? { sourceName: source.name } : {}),
        ...(source.path ? { sourcePath: source.path } : {}),
        ...(source.isContainer ? { fromContainer: true } : {}),
      };
    });
    return { ...entry, evidence };
  });
}

/**
 * The evidence rows worth showing. Finishing a path, a level and a course inside it each leave a
 * row, and the course row already names the path ("<course> in <path>") - so rows for the path
 * itself or one of its levels are dropped when a course/assessment row was earned in the same path.
 * Such a row that stands alone stays, so a skill gained only by finishing the path or a level still
 * shows its proof.
 */
export function visibleEvidence(evidence: SkillEvidence[]): SkillEvidence[] {
  const isContainerRow = (e: SkillEvidence) => e.fromContainer === true || e.sourcePath?.pathId === e.sourceId;
  const pathsWithOtherRows = new Set(
    evidence.filter((e) => e.sourcePath && !isContainerRow(e)).map((e) => e.sourcePath?.pathId)
  );
  return evidence.filter((e) => !(isContainerRow(e) && pathsWithOtherRows.has(e.sourcePath?.pathId)));
}

/** The enrolled paths that teach a gained skill, other than the one(s) it was earned in. */
export function alsoTaughtIn(entry: MySkillEntry): SkillPathRef[] {
  const earnedIn = new Set(entry.evidence.map((e) => e.sourcePath?.pathId).filter(Boolean));
  return entry.paths.filter((p) => !earnedIn.has(p.pathId));
}
