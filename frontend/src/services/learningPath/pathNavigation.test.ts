import { describe, it, expect } from 'vitest';
import { getPathNeighbours } from './pathNavigation';
import type { LearningPathModel, LPCourseNode, LevelStatusKey } from '@/types/learningPathTypes';

const course = (identifier: string, leafIds: string[]): LPCourseNode => ({
  identifier,
  name: identifier,
  leafNodesCount: leafIds.length,
  leafIds,
  skills: [],
  skillCodes: [],
  isAssessmentCourse: false,
});

const model: LearningPathModel = {
  identifier: 'lp',
  name: 'LP',
  policy: 'Fixed',
  levels: [
    { identifier: 'L1', name: 'L1', index: 0, skills: [], skillCodes: [], courses: [course('c1', ['a', 'b']), course('c2', ['c'])] },
    { identifier: 'L2', name: 'L2', index: 1, skills: [], skillCodes: [], courses: [course('c3', ['d', 'e'])] },
  ],
  priorAssessment: course('prior', ['p1', 'p2']),
  allSkills: [],
  allSkillCodes: [],
  courseTotal: 3,
  leafTotal: 5,
};

const open: LevelStatusKey[] = ['completed', 'active'];

describe('getPathNeighbours', () => {
  it('steps within a course', () => {
    expect(getPathNeighbours(model, open, 'c1', 'a', ['a', 'b'])).toEqual({
      previous: undefined,
      next: { courseId: 'c1', contentId: 'b' },
    });
  });

  it("carries on from a course's last content into the next course", () => {
    expect(getPathNeighbours(model, open, 'c1', 'b', ['a', 'b'])).toEqual({
      previous: { courseId: 'c1', contentId: 'a' },
      next: { courseId: 'c2', contentId: 'c' },
    });
  });

  it("crosses level boundaries both ways", () => {
    expect(getPathNeighbours(model, open, 'c2', 'c', ['c']).next).toEqual({ courseId: 'c3', contentId: 'd' });
    expect(getPathNeighbours(model, open, 'c3', 'd', ['d', 'e']).previous).toEqual({ courseId: 'c2', contentId: 'c' });
  });

  it("has no next on the last level's last content", () => {
    expect(getPathNeighbours(model, open, 'c3', 'e', ['d', 'e']).next).toBeUndefined();
  });

  it('includes waived and credited levels', () => {
    const statuses: LevelStatusKey[] = ['waived', 'credited'];
    expect(getPathNeighbours(model, statuses, 'c2', 'c', ['c']).next).toEqual({ courseId: 'c3', contentId: 'd' });
  });

  it('never steps into a locked level', () => {
    expect(getPathNeighbours(model, ['active', 'locked'], 'c2', 'c', ['c']).next).toBeUndefined();
  });

  it('steps within an assessment that sits outside the levels', () => {
    expect(getPathNeighbours(model, open, 'prior', 'p1', ['p1', 'p2'])).toEqual({
      previous: undefined,
      next: { courseId: 'prior', contentId: 'p2' },
    });
  });

  it('returns nothing for content it cannot place', () => {
    expect(getPathNeighbours(model, open, 'prior', 'zz', ['p1', 'p2'])).toEqual({});
  });
});
