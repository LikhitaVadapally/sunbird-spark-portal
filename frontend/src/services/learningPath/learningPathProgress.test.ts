import { describe, it, expect } from 'vitest';
import { parseLearningPath } from './learningPathMapper';
import {
  computeCourseProgress,
  computeLevelProgress,
  computePathProgress,
  deriveLevelStatuses,
  isAwaitingNextCourse,
  isCertificateUnlocked,
  isCourseLocked,
  isOutcomeUnlocked,
  getAssessmentScore,
  getResumeTarget,
} from './learningPathProgress';
import { LP_HIERARCHY_NO_ASSESSMENTS } from './__fixtures__/lpHierarchyNoAssessments.fixture';
import { LP_HIERARCHY_WITH_ASSESSMENTS } from './__fixtures__/lpHierarchyWithAssessments.fixture';
import { normaliseSummaryRecords, getPathSummary, indexSummaryByCollectionId } from '../viewer/summaryMapper';
import type { ViewerSummaryListResponse, ViewerSummaryRecord } from '../../types/viewerServiceTypes';

// Real /v1/summary/list/{userId} response for the known-good account — all three records at 100%.
const ALL_DONE_RESPONSE: ViewerSummaryListResponse = {
  response: [
    {
      batchId: '0146338062206566400:do_214631618315042816133',
      userId: 'b8bc0092-2dbc-457b-8fc4-100664df1bb9',
      contentStatus: { do_214631615408873472110: 2 },
      completionPercentage: 100,
      progress: 1,
      lastReadContentId: null,
      courseId: 'do_214631618315042816133',
      status: 2,
      active: true,
    } as unknown as ViewerSummaryRecord,
    {
      batchId: '0146338062206566400:do_2146316303263006721126',
      userId: 'b8bc0092-2dbc-457b-8fc4-100664df1bb9',
      contentStatus: { do_21463158442296934411: 2, do_214631592231313408130: 2 },
      completionPercentage: 100,
      progress: 2,
      lastReadContentId: 'do_214631592231313408130',
      courseId: 'do_2146316303263006721126',
      status: 2,
      active: true,
    } as unknown as ViewerSummaryRecord,
    {
      batchId: '0146338062206566400',
      userId: 'b8bc0092-2dbc-457b-8fc4-100664df1bb9',
      contentStatus: {
        do_21463158442296934411: 2,
        do_214631592231313408130: 2,
        do_214631615408873472110: 2,
      },
      completionPercentage: 100,
      progress: 3,
      lastReadContentId: 'do_214631615408873472110',
      courseId: 'do_2146317230884208641312',
      status: 2,
      active: true,
    } as unknown as ViewerSummaryRecord,
  ],
};

// A partial-progress variant: Level-1's course fully done, Level-2's course untouched.
const PARTIAL_RESPONSE: ViewerSummaryListResponse = {
  response: [
    {
      batchId: '0146338062206566400:do_2146316303263006721126',
      userId: 'user-1',
      contentStatus: { do_21463158442296934411: 2, do_214631592231313408130: 2 },
      completionPercentage: 100,
      progress: 2,
      lastReadContentId: 'do_214631592231313408130',
      courseId: 'do_2146316303263006721126',
      status: 2,
      active: true,
    } as unknown as ViewerSummaryRecord,
    {
      batchId: '0146338062206566400',
      userId: 'user-1',
      contentStatus: { do_21463158442296934411: 2, do_214631592231313408130: 2 },
      completionPercentage: 66,
      progress: 2,
      lastReadContentId: 'do_214631592231313408130',
      courseId: 'do_2146317230884208641312',
      status: 1,
      active: true,
    } as unknown as ViewerSummaryRecord,
  ],
};

describe('computeCourseProgress', () => {
  const model = parseLearningPath(LP_HIERARCHY_NO_ASSESSMENTS);
  const course1 = model.levels[0]!.courses[0]!; // do_2146316303263006721126, 2 leaves

  it('uses the course record completionPercentage when present', () => {
    const records = normaliseSummaryRecords(ALL_DONE_RESPONSE);
    const byId = indexSummaryByCollectionId(records);

    const result = computeCourseProgress(course1, byId);
    expect(result.pct).toBe(100);
    expect(result.completed).toBe(2);
    expect(result.total).toBe(2);
    expect(result.status).toBe('completed');
  });

  it('falls back to the path record contentStatus map when no per-course record exists', () => {
    const records = normaliseSummaryRecords(PARTIAL_RESPONSE);
    const byId = indexSummaryByCollectionId(records);
    const pathSummary = getPathSummary(records, 'do_2146317230884208641312');

    // course2 (Level-2, do_214631618315042816133) has no dedicated record in PARTIAL_RESPONSE.
    const course2 = model.levels[1]!.courses[0]!;
    const result = computeCourseProgress(course2, byId, pathSummary);

    expect(result.total).toBe(1);
    expect(result.completed).toBe(0);
    expect(result.pct).toBe(0);
    expect(result.status).toBe('notStarted');
  });

  it('returns zero progress when the user is not enrolled (no records at all)', () => {
    const result = computeCourseProgress(course1, new Map());
    expect(result).toEqual({ pct: 0, completed: 0, total: 2, status: 'notStarted', optional: false, open: false });
  });

  // Regression: a stale aggregate completionPercentage must never mask a
  // just-completed leaf confirmed via the optimistic patch / summary/read.
  it('takes the max of completionPercentage and contentStatus-derived progress (stale aggregate)', () => {
    const staleRecord = {
      collectionId: course1.identifier,
      contextId: 'batch:course',
      active: true,
      status: 1,
      progress: 0,
      completionPercentage: 0,
      contentStatus: { do_21463158442296934411: 2, do_214631592231313408130: 2 },
    } as unknown as ViewerSummaryRecord;
    const byId = indexSummaryByCollectionId([staleRecord]);

    const result = computeCourseProgress(course1, byId);
    expect(result.pct).toBe(100);
    expect(result.completed).toBe(2);
    expect(result.status).toBe('completed');
  });

  // Regression (found live): an unrelated near-empty summary record for this exact course id -
  // e.g. a stray/legacy standalone enrolment, or one created before the per-course fan-out
  // existed - has `contentStatus: {}` (present, not null/undefined). An `??` fallback to
  // pathSummary would never trigger since `{}` is truthy, silently reporting 0% for a Level
  // whose leaves are actually all complete on the path record.
  it('merges the path record contentStatus in even when a near-empty per-course record exists', () => {
    const emptyStandaloneRecord = {
      collectionId: course1.identifier,
      contextId: 'unrelated-standalone-batch',
      active: true,
      status: 0,
      progress: 0,
      completionPercentage: null,
      contentStatus: {},
    } as unknown as ViewerSummaryRecord;
    const byId = indexSummaryByCollectionId([emptyStandaloneRecord]);
    const pathSummary = {
      collectionId: 'lp-root',
      contextId: 'lp-batch',
      active: true,
      status: 1,
      progress: 2,
      completionPercentage: 75,
      contentStatus: { do_21463158442296934411: 2, do_214631592231313408130: 2 },
    } as unknown as ViewerSummaryRecord;

    const result = computeCourseProgress(course1, byId, pathSummary);
    expect(result.pct).toBe(100);
    expect(result.completed).toBe(2);
    expect(result.status).toBe('completed');
  });

  it('takes the max the other way round: a fresh aggregate is not masked by a stale/empty contentStatus', () => {
    const record = {
      collectionId: course1.identifier,
      contextId: 'batch:course',
      active: true,
      status: 2,
      progress: 2,
      completionPercentage: 100,
      contentStatus: {},
    } as unknown as ViewerSummaryRecord;
    const byId = indexSummaryByCollectionId([record]);

    const result = computeCourseProgress(course1, byId);
    expect(result.pct).toBe(100);
    expect(result.status).toBe('completed');
  });
});

describe('computeLevelProgress / computePathProgress', () => {
  const model = parseLearningPath(LP_HIERARCHY_NO_ASSESSMENTS);

  it('reports 100% path and level progress for the known-good, fully-completed account', () => {
    const records = normaliseSummaryRecords(ALL_DONE_RESPONSE);
    const byId = indexSummaryByCollectionId(records);
    const pathSummary = getPathSummary(records, model.identifier);

    const pathProgress = computePathProgress(model, pathSummary, byId);
    expect(pathProgress.pct).toBe(100);
    expect(pathProgress.doneLevels).toBe(2);
    expect(pathProgress.levelCount).toBe(2);

    model.levels.forEach((level) => {
      const levelProgress = computeLevelProgress(level, byId, pathSummary);
      expect(levelProgress.pct).toBe(100);
      expect(levelProgress.doneCourses).toBe(1);
    });
  });

  it('reports partial progress correctly: Level-1 done, Level-2 not started', () => {
    const records = normaliseSummaryRecords(PARTIAL_RESPONSE);
    const byId = indexSummaryByCollectionId(records);
    const pathSummary = getPathSummary(records, model.identifier);

    const pathProgress = computePathProgress(model, pathSummary, byId);
    expect(pathProgress.pct).toBe(66);
    expect(pathProgress.doneLevels).toBe(1);

    expect(computeLevelProgress(model.levels[0]!, byId, pathSummary).pct).toBe(100);
    expect(computeLevelProgress(model.levels[1]!, byId, pathSummary).pct).toBe(0);
  });

  it('returns zero path progress for a not-enrolled user (no summary record)', () => {
    const result = computePathProgress(model, undefined, new Map());
    expect(result).toEqual({ pct: 0, completed: 0, total: model.leafTotal, doneLevels: 0, levelCount: 2 });
  });
});

describe('deriveLevelStatuses', () => {
  const model = parseLearningPath(LP_HIERARCHY_NO_ASSESSMENTS);
  const at = (pct: number) => ({ pct, completed: 0, total: 1, doneCourses: 0 });

  it('follows the enrolments: a level with no open course is locked', () => {
    expect(deriveLevelStatuses(model, [at(50), at(0)], [true, false])).toEqual(['active', 'locked']);
    expect(deriveLevelStatuses(model, [at(100), at(0)], [true, true])).toEqual(['completed', 'notStarted']);
  });

  it('keeps the next level locked until its enrolment arrives, even when the previous one is done', () => {
    expect(deriveLevelStatuses(model, [at(100), at(0)], [true, false])).toEqual(['completed', 'locked']);
  });

  it('a waiver entry overrides the derived status', () => {
    const statuses = deriveLevelStatuses(model, [at(0), at(0)], [false, false], {
      [model.levels[0]!.identifier]: { status: 'waived', note: 'Waived - scored 5/5' },
    });
    expect(statuses).toEqual(['waived', 'locked']);
  });

  // Regression: an unenrolled visitor with stale or foreign completion data must never see an
  // openable-looking level.
  it('locks every level when not enrolled in the path, regardless of progress data', () => {
    expect(deriveLevelStatuses(model, [at(100), at(50)], [true, true], {}, false)).toEqual(['locked', 'locked']);
  });
});

describe('course locking', () => {
  const model = parseLearningPath(LP_HIERARCHY_WITH_ASSESSMENTS);
  const first = model.levels[0]!.courses[0]!;
  const enrolled = (id: string) =>
    new Map([[id, { collectionId: id, contextId: `lp:${id}`, active: true, status: 0, progress: 0 } as ViewerSummaryRecord]]);
  const path = (extra: Partial<ViewerSummaryRecord>) =>
    ({ collectionId: model.identifier, contextId: 'lp', active: true, status: 0, progress: 0, ...extra }) as ViewerSummaryRecord;

  it('locks a course until the learner is enrolled in it', () => {
    expect(isCourseLocked(model, first.identifier, new Map())).toBe(true);
    expect(isCourseLocked(model, first.identifier, enrolled(first.identifier))).toBe(false);
  });

  it('keeps optional and finished courses open without an enrolment', () => {
    expect(isCourseLocked(model, first.identifier, new Map(), path({ optionalNodes: [first.identifier] }))).toBe(false);
    const done = Object.fromEntries(first.leafIds.map((id) => [id, 2]));
    expect(isCourseLocked(model, first.identifier, new Map(), path({ contentStatus: done }))).toBe(false);
  });

  it('locks the outcome assessment like any other course, but never the prior', () => {
    expect(isCourseLocked(model, model.outcomeAssessment!.identifier, new Map())).toBe(true);
    expect(isCourseLocked(model, model.priorAssessment!.identifier, new Map())).toBe(false);
  });

  it('is awaiting the next course only while required courses remain and none is open', () => {
    expect(isAwaitingNextCourse(model, new Map())).toBe(true);
    expect(isAwaitingNextCourse(model, enrolled(first.identifier))).toBe(false);
    const all = [...model.levels.flatMap((l) => l.courses), model.outcomeAssessment!].map((c) => c.identifier);
    expect(isAwaitingNextCourse(model, new Map(), path({ optionalNodes: all }))).toBe(false);
  });
});

describe('isOutcomeUnlocked', () => {
  it('unlocks only when every Level is 100%', () => {
    expect(isOutcomeUnlocked([{ pct: 100, completed: 1, total: 1, doneCourses: 1 }])).toBe(true);
    expect(
      isOutcomeUnlocked([
        { pct: 100, completed: 1, total: 1, doneCourses: 1 },
        { pct: 90, completed: 0, total: 1, doneCourses: 0 },
      ])
    ).toBe(false);
    expect(isOutcomeUnlocked([])).toBe(false);
  });
});

describe('isCertificateUnlocked', () => {
  const doneLevels = [{ pct: 100, completed: 1, total: 1, doneCourses: 1 }];
  const done = { pct: 100, completed: 1, total: 1, status: 'completed' as const };
  const notStarted = { pct: 0, completed: 0, total: 1, status: 'notStarted' as const };

  it('stays locked while any Level is incomplete', () => {
    const partial = [...doneLevels, { pct: 50, completed: 0, total: 1, doneCourses: 0 }];
    expect(isCertificateUnlocked(true, partial, done)).toBe(false);
  });

  it('stays locked when the Levels are done but the outcome assessment is not attempted', () => {
    expect(isCertificateUnlocked(true, doneLevels, notStarted)).toBe(false);
    expect(isCertificateUnlocked(true, doneLevels, null)).toBe(false);
  });

  it('unlocks once the Levels and the outcome assessment are both complete', () => {
    expect(isCertificateUnlocked(true, doneLevels, done)).toBe(true);
  });

  // Regression: gating on the whole-path percentage left this permanently locked,
  // because that figure counts the outcome assessment's own still-incomplete leaf.
  it('unlocks on Levels alone when the path has no outcome assessment', () => {
    expect(isCertificateUnlocked(false, doneLevels, null)).toBe(true);
    expect(isCertificateUnlocked(false, [], null)).toBe(false);
  });
});

describe('getAssessmentScore', () => {
  it('returns the score when assessmentStatus is present (spec-shaped response)', () => {
    const record = {
      assessmentStatus: { qs_outcome: { score: 25, max_score: 30 } },
    } as unknown as ViewerSummaryRecord;

    expect(getAssessmentScore('qs_outcome', record)).toEqual({ score: 25, maxScore: 30 });
  });

  it('returns null when assessmentStatus is absent (live response today)', () => {
    const record = { contentStatus: {} } as unknown as ViewerSummaryRecord;
    expect(getAssessmentScore('qs_outcome', record)).toBeNull();
    expect(getAssessmentScore(undefined, record)).toBeNull();
    expect(getAssessmentScore('qs_outcome', undefined)).toBeNull();
  });
});

describe('getResumeTarget', () => {
  const model = parseLearningPath(LP_HIERARCHY_NO_ASSESSMENTS);

  it('prefers the path record lastReadContentId when it maps to a known course', () => {
    const records = normaliseSummaryRecords(PARTIAL_RESPONSE);
    const pathSummary = getPathSummary(records, model.identifier);

    const target = getResumeTarget(model, pathSummary);
    expect(target).toEqual({
      collectionId: 'do_2146316303263006721126',
      contentId: 'do_214631592231313408130',
      contextId: '0146338062206566400:do_2146316303263006721126',
    });
  });

  it('falls back to the first incomplete leaf in document order when lastReadContentId is absent', () => {
    const noLastRead: ViewerSummaryListResponse = {
      response: [
        {
          batchId: '0146338062206566400',
          userId: 'user-1',
          contentStatus: { do_21463158442296934411: 2 },
          completionPercentage: 33,
          progress: 1,
          lastReadContentId: null,
          courseId: model.identifier,
          status: 1,
          active: true,
        } as unknown as ViewerSummaryRecord,
      ],
    };
    const records = normaliseSummaryRecords(noLastRead);
    const pathSummary = getPathSummary(records, model.identifier);

    const target = getResumeTarget(model, pathSummary);
    expect(target).toEqual({
      collectionId: 'do_2146316303263006721126',
      contentId: 'do_214631592231313408130',
      contextId: '0146338062206566400:do_2146316303263006721126',
    });
  });

  it('returns null for a not-enrolled user (no path summary)', () => {
    expect(getResumeTarget(model, undefined)).toBeNull();
  });

  it('returns null once the whole path is complete', () => {
    const records = normaliseSummaryRecords(ALL_DONE_RESPONSE);
    const pathSummary = getPathSummary(records, model.identifier);
    // lastReadContentId maps to a known course, so this exercises the "found but nothing left" tail too:
    // remove it to force the fallback scan, which should find no incomplete leaf.
    const noLastRead = { ...pathSummary, lastReadContentId: null } as typeof pathSummary;
    expect(getResumeTarget(model, noLastRead)).toBeNull();
  });

  // Regression: with duplicate LP enrolments, the resume target's contextId
  // must be the per-course fan-out record's own contextId, not a blindly
  // constructed `<lpContextId>:<courseId>` that may have no enrolment record.
  it('resolves the resume target contextId from the fan-out record when duplicate enrolments exist', () => {
    const records = normaliseSummaryRecords(PARTIAL_RESPONSE);
    const pathSummary = getPathSummary(records, model.identifier);
    // Replace the course's own fan-out record (batch matches pathSummary's
    // contextId) with one under a DIFFERENT batch - the situation observed
    // live, where the LP is enrolled twice and only one batch got fanned out.
    const recordsWithRelocatedFanOut = records
      .filter((r) => r.collectionId !== 'do_2146316303263006721126')
      .concat({
        collectionId: 'do_2146316303263006721126',
        contextId: 'OTHER_BATCH:do_2146316303263006721126',
        active: true,
        status: 1,
        progress: 1,
        contentStatus: {},
      } as unknown as ViewerSummaryRecord);

    const target = getResumeTarget(model, pathSummary, recordsWithRelocatedFanOut);
    expect(target).toEqual({
      collectionId: 'do_2146316303263006721126',
      contentId: 'do_214631592231313408130',
      contextId: 'OTHER_BATCH:do_2146316303263006721126',
    });
  });

  it('targets the prior assessment first when it exists and is incomplete', () => {
    const withAssessModel = parseLearningPath(LP_HIERARCHY_WITH_ASSESSMENTS);
    const pathSummary = {
      contextId: 'batch-full',
      contentStatus: {},
      lastReadContentId: null,
    } as unknown as ViewerSummaryRecord;

    const target = getResumeTarget(withAssessModel, pathSummary);
    expect(target).toEqual({
      collectionId: 'course_prior',
      contentId: 'qs_prior',
      contextId: 'batch-full:course_prior',
    });
  });
});
