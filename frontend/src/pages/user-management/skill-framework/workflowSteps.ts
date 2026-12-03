export const WORKFLOW_STEPS = ['framework', 'download', 'check', 'save', 'publish'] as const;
export type WorkflowStep = (typeof WORKFLOW_STEPS)[number];
export type StepState = 'done' | 'current' | 'upcoming' | 'problem';

/** What TermSheetWorkflow knows about how far the admin has got once a framework is open. */
export interface WorkflowProgress {
  downloaded: boolean;
  fileChosen: boolean;
  /** The validate call itself failed (network, server), or the sheet has row errors. */
  checkFailed: boolean;
  checkPassed: boolean;
  saveFailed: boolean;
  saved: boolean;
  publishFailed: boolean;
  published: boolean;
}

export const NO_PROGRESS: WorkflowProgress = {
  downloaded: false, fileChosen: false, checkFailed: false, checkPassed: false,
  saveFailed: false, saved: false, publishFailed: false, published: false,
};

/**
 * Each step's state for the step train. Steps finish in order, so the first step that isn't done
 * is where the admin is: `problem` if its last attempt failed, else `current`; the rest are
 * `upcoming`. Choosing a file counts as having the sheet, so an admin who already has one isn't
 * held at Download.
 */
export function workflowStepStates(frameworkChosen: boolean, p: WorkflowProgress = NO_PROGRESS): Record<WorkflowStep, StepState> {
  const done: Record<WorkflowStep, boolean> = {
    framework: frameworkChosen,
    download: frameworkChosen && (p.downloaded || p.fileChosen || p.checkPassed),
    check: frameworkChosen && p.checkPassed,
    save: frameworkChosen && p.saved,
    publish: frameworkChosen && p.published,
  };
  const failed: Record<WorkflowStep, boolean> = {
    framework: false,
    download: false,
    check: p.checkFailed,
    save: p.saveFailed,
    publish: p.publishFailed,
  };
  let reached = false;
  return Object.fromEntries(WORKFLOW_STEPS.map((step) => {
    if (!reached && done[step]) return [step, 'done'];
    if (reached) return [step, 'upcoming'];
    reached = true;
    return [step, failed[step] ? 'problem' : 'current'];
  })) as Record<WorkflowStep, StepState>;
}
