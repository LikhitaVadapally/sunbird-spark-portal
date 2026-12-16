import { describe, it, expect } from 'vitest';
import { alsoTaughtIn, indexPathNodes, visibleEvidence, withEvidenceSources } from './evidenceSources';
import { getMostReinforcedSkills } from './mySkills';
import type { EvidenceSource } from './evidenceSources';
import type { MySkillEntry, SkillPathRef } from './mySkills';
import type { HierarchyContentNode } from '../../types/collectionTypes';
import type { SkillEvidence } from '../../types/skillServiceTypes';

const ICU: SkillPathRef = { pathId: 'do_icu', contextId: 'b1', pathName: 'ICU Nurse Induction V3' };
const OTHER: SkillPathRef = { pathId: 'do_other', pathName: 'Ward Basics' };

const tree: HierarchyContentNode = {
  identifier: 'do_icu',
  name: 'ICU Nurse Induction V3',
  children: [
    {
      identifier: 'do_level',
      name: 'Level 1',
      children: [{ identifier: 'do_assess', name: 'ICU Final Assessment' }, { identifier: 'do_unnamed' }],
    },
  ],
};

function gained(sourceId: string, paths: SkillPathRef[]): MySkillEntry {
  return {
    code: 'dosage',
    gained: true,
    source: 'assessment',
    evidence: [{ evidenceId: 'e1', sourceType: 'ASSESSMENT', sourceId, revoked: false }],
    paths,
  };
}

describe('indexPathNodes', () => {
  it('indexes every node, at any depth, with its name and the path', () => {
    const index = indexPathNodes(tree, ICU);
    expect(index.get('do_assess')).toEqual({ name: 'ICU Final Assessment', path: ICU });
    expect(index.get('do_icu')).toEqual({ name: 'ICU Nurse Induction V3', path: ICU, isContainer: true });
    expect(index.get('do_unnamed')).toEqual({ path: ICU });
  });

  it('marks the path and its levels as containers, and nothing below them', () => {
    const index = indexPathNodes(tree, ICU);
    expect(index.get('do_icu')?.isContainer).toBe(true);
    expect(index.get('do_level')?.isContainer).toBe(true);
    expect(index.get('do_assess')?.isContainer).toBeUndefined();
  });

  it('survives a node that contains itself', () => {
    const loop: HierarchyContentNode = { identifier: 'a', children: [] };
    loop.children?.push(loop);
    expect(indexPathNodes(loop, ICU).size).toBe(1);
  });
});

describe('withEvidenceSources', () => {
  const sources = indexPathNodes(tree, ICU);

  it('names the source and the path it was earned in', () => {
    const [entry] = withEvidenceSources([gained('do_assess', [ICU])], sources);
    expect(entry?.evidence[0]).toEqual(expect.objectContaining({ sourceName: 'ICU Final Assessment', sourcePath: ICU }));
    expect(entry?.evidence[0]?.fromContainer).toBeUndefined();
  });

  it('flags evidence whose source is one of the path\'s levels', () => {
    const [entry] = withEvidenceSources([gained('do_level', [ICU])], sources);
    expect(entry?.evidence[0]).toEqual(expect.objectContaining({ sourceName: 'Level 1', fromContainer: true }));
  });

  it('keeps every teaching path; "also taught in" drops the one it was earned in', () => {
    const [entry] = withEvidenceSources([gained('do_assess', [ICU, OTHER])], sources);
    expect(entry?.paths).toEqual([ICU, OTHER]);
    expect(alsoTaughtIn(entry!)).toEqual([OTHER]);
  });

  it('still counts the earned-in path as reinforcing the skill', () => {
    // Taught by two paths, earned in one: it is reinforced by two, so it stays in the insight.
    const entries = withEvidenceSources([gained('do_assess', [ICU, OTHER])], sources);
    expect(getMostReinforcedSkills(entries).map((e) => e.code)).toEqual(['dosage']);
  });

  it('leaves evidence from an unknown source untouched', () => {
    const [entry] = withEvidenceSources([gained('do_elsewhere', [ICU])], sources);
    expect(entry?.evidence[0]?.sourceName).toBeUndefined();
    expect(entry?.evidence[0]?.sourcePath).toBeUndefined();
    expect(entry?.paths).toEqual([ICU]);
  });

  it('names a directly enrolled course without a path', () => {
    const named = new Map<string, EvidenceSource>([['do_course', { name: 'usf skill test' }]]);
    const [entry] = withEvidenceSources([gained('do_course', [])], named);
    expect(entry?.evidence[0]).toEqual(expect.objectContaining({ sourceName: 'usf skill test' }));
    expect(entry?.evidence[0]?.sourcePath).toBeUndefined();
  });
});

describe('visibleEvidence', () => {
  const row = (evidenceId: string, sourceId: string, sourcePath?: SkillPathRef): SkillEvidence => ({
    evidenceId,
    sourceType: 'COURSE',
    sourceId,
    revoked: false,
    ...(sourcePath ? { sourcePath } : {}),
  });

  it("drops a path's own row when a course row was earned in the same path", () => {
    const shown = visibleEvidence([row('path', 'do_icu', ICU), row('course', 'do_course', ICU)]);
    expect(shown.map((e) => e.evidenceId)).toEqual(['course']);
  });

  it('drops a level row when a course row was earned in the same path', () => {
    const level = { ...row('level', 'do_level', ICU), fromContainer: true };
    const shown = visibleEvidence([row('course', 'do_course', ICU), level]);
    expect(shown.map((e) => e.evidenceId)).toEqual(['course']);
  });

  it('keeps a level row when nothing else was earned in that path', () => {
    const level = { ...row('level', 'do_level', ICU), fromContainer: true };
    expect(visibleEvidence([level]).map((e) => e.evidenceId)).toEqual(['level']);
  });

  it("keeps a path's own row when nothing else was earned in that path", () => {
    const shown = visibleEvidence([row('path', 'do_icu', ICU), row('course', 'do_course', OTHER)]);
    expect(shown.map((e) => e.evidenceId)).toEqual(['path', 'course']);
  });

  it('leaves rows outside any path alone', () => {
    const shown = visibleEvidence([row('cert', 'nrp-42'), row('course', 'do_course')]);
    expect(shown.map((e) => e.evidenceId)).toEqual(['cert', 'course']);
  });
});
