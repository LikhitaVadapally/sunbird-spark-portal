import type { LearningPathModel, LevelStatusKey } from '@/types/learningPathTypes';

export interface PathLeaf {
  courseId: string;
  contentId: string;
}

export interface PathNeighbours {
  previous?: PathLeaf;
  next?: PathLeaf;
}

/**
 * The Previous/Next targets for the learning path player. Steps through every level's courses in
 * reading order, so the buttons carry on across course and level boundaries until the last level's
 * last course's last content. Courses the learner already holds the skills for are included: the
 * learner chose to click, so they can revisit them. Never steps into a locked level.
 *
 * Content outside the levels (prior/outcome assessments) steps within its own course only.
 */
export function getPathNeighbours(
  model: LearningPathModel,
  levelStatuses: LevelStatusKey[],
  courseId: string,
  contentId: string,
  courseLeafIds: string[]
): PathNeighbours {
  const leaves = model.levels.flatMap((level, i) =>
    levelStatuses[i] === 'locked'
      ? []
      : level.courses.flatMap((course) =>
          course.leafIds.map((leaf) => ({ courseId: course.identifier, contentId: leaf }))
        )
  );

  const at = leaves.findIndex((l) => l.courseId === courseId && l.contentId === contentId);
  if (at >= 0) return { previous: leaves[at - 1], next: leaves[at + 1] };

  const i = courseLeafIds.indexOf(contentId);
  if (i < 0) return {};
  const toLeaf = (id: string | undefined) => (id ? { courseId, contentId: id } : undefined);
  return { previous: toLeaf(courseLeafIds[i - 1]), next: toLeaf(courseLeafIds[i + 1]) };
}
