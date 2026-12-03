import { describe, it, expect } from 'vitest';
import { NO_PROGRESS, workflowStepStates } from './workflowSteps';

const p = (over = {}) => ({ ...NO_PROGRESS, ...over });

describe('workflowStepStates', () => {
  it('starts at the framework step', () => {
    expect(workflowStepStates(false)).toEqual({
      framework: 'current', download: 'upcoming', check: 'upcoming', save: 'upcoming', publish: 'upcoming',
    });
  });

  it('moves to download once a framework is open', () => {
    expect(workflowStepStates(true)).toMatchObject({ framework: 'done', download: 'current', check: 'upcoming' });
  });

  it('counts a downloaded sheet, or a chosen file, as having the sheet', () => {
    expect(workflowStepStates(true, p({ downloaded: true }))).toMatchObject({ download: 'done', check: 'current' });
    expect(workflowStepStates(true, p({ fileChosen: true }))).toMatchObject({ download: 'done', check: 'current' });
  });

  it('marks a failed check as the problem step and nothing after it', () => {
    expect(workflowStepStates(true, p({ fileChosen: true, checkFailed: true })))
      .toMatchObject({ check: 'problem', save: 'upcoming', publish: 'upcoming' });
  });

  it('walks through save and publish, flagging failures', () => {
    expect(workflowStepStates(true, p({ fileChosen: true, checkPassed: true }))).toMatchObject({ check: 'done', save: 'current' });
    expect(workflowStepStates(true, p({ fileChosen: true, checkPassed: true, saveFailed: true }))).toMatchObject({ save: 'problem' });
    expect(workflowStepStates(true, p({ fileChosen: true, checkPassed: true, saved: true }))).toMatchObject({ save: 'done', publish: 'current' });
    expect(workflowStepStates(true, p({ fileChosen: true, checkPassed: true, saved: true, publishFailed: true }))).toMatchObject({ publish: 'problem' });
  });

  it('is all done once published', () => {
    expect(Object.values(workflowStepStates(true, p({ fileChosen: true, checkPassed: true, saved: true, published: true }))))
      .toEqual(['done', 'done', 'done', 'done', 'done']);
  });

  it('ignores progress while no framework is open', () => {
    expect(workflowStepStates(false, p({ downloaded: true, checkPassed: true }))).toMatchObject({ framework: 'current', download: 'upcoming' });
  });
});
