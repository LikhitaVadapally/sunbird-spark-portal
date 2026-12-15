import { FiAlertCircle, FiCheck } from 'react-icons/fi';
import { useAppI18n } from '@/hooks/useAppI18n';
import { cn } from '@/lib/utils';
import type { StepState } from './workflowSteps';

export interface TrainStep {
  key: string;
  label: string;
  state: StepState;
  /** Done steps only: go back to that step. */
  onSelect?: () => void;
}

// Colour carries the state and the icon repeats it, so it still reads without colour vision.
// Green and red mean done and problem everywhere in the portal; the current step takes the org's
// theme accent so the train matches the tenant's branding.
const BOX: Record<StepState, string> = {
  done: 'bg-sunbird-success-green border-sunbird-success-green text-white',
  current: 'bg-sunbird-theme-accent border-sunbird-theme-accent text-white ring-4 ring-sunbird-theme-accent/20',
  upcoming: 'bg-white border-sunbird-gray-d0 text-sunbird-gray-75',
  problem: 'bg-sunbird-brick border-sunbird-brick text-white',
};
const LABEL: Record<StepState, string> = {
  done: 'text-sunbird-charcoal',
  current: 'font-semibold text-sunbird-charcoal',
  upcoming: 'text-sunbird-gray-75',
  problem: 'font-semibold text-sunbird-brick',
};

function StepBox({ state, n }: { state: StepState; n: number }) {
  return (
    <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 text-sm font-semibold transition-colors', BOX[state])} aria-hidden="true">
      {state === 'done' ? <FiCheck className="h-4 w-4" /> : state === 'problem' ? <FiAlertCircle className="h-4 w-4" /> : n}
    </span>
  );
}

/**
 * Progress train across the top of a multi-step flow. Wide screens get every step joined by a
 * line that turns green as steps finish; narrow screens get "Step n of m" and a progress bar,
 * since five labelled boxes don't fit a phone.
 */
export function StepTrain({ steps, testId = 'step-train' }: { steps: TrainStep[]; testId?: string }) {
  const { t } = useAppI18n();
  const activeIndex = Math.max(0, steps.findIndex((s) => s.state === 'current' || s.state === 'problem'));
  const allDone = steps.every((s) => s.state === 'done');
  const shown = allDone ? steps.length : activeIndex + 1;
  const active = steps[allDone ? steps.length - 1 : activeIndex];
  const stateText = (state: StepState) => t(`userManagement.skillFramework.train.state.${state}`);

  return (
    <nav aria-label={t('userManagement.skillFramework.train.label')} data-testid={testId}>
      <ol className="hidden items-start sm:flex">
        {steps.map((step, i) => {
          const body = (
            <>
              <StepBox state={step.state} n={i + 1} />
              <span className={cn('mt-2 text-center text-xs leading-tight', LABEL[step.state])}>{step.label}</span>
              <span className="sr-only">{`, ${stateText(step.state)}`}</span>
            </>
          );
          return (
            <li
              key={step.key}
              className="relative flex flex-1 flex-col items-center"
              aria-current={step.state === 'current' || step.state === 'problem' ? 'step' : undefined}
              data-testid={`${testId}-${step.key}`}
              data-state={step.state}
            >
              {/* The line into this step: green once the step before it is done. */}
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute top-4 h-0.5 -translate-y-1/2',
                    steps[i - 1]!.state === 'done' ? 'bg-sunbird-success-green' : 'bg-sunbird-gray-d0'
                  )}
                  // From the previous box's edge to this box's edge (boxes are 2rem, plus a 0.25rem gap).
                  style={{ insetInlineEnd: 'calc(50% + 1.25rem)', width: 'calc(100% - 2.5rem)' }}
                />
              )}
              {step.state === 'done' && step.onSelect ? (
                <button
                  type="button"
                  onClick={step.onSelect}
                  className="relative z-10 flex flex-col items-center rounded-lg px-1 hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-sunbird-theme-accent"
                  title={t('userManagement.skillFramework.train.goBack', { step: step.label })}
                >
                  {body}
                </button>
              ) : (
                <div className="relative z-10 flex flex-col items-center px-1">{body}</div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="flex flex-col gap-2 sm:hidden" data-testid={`${testId}-compact`}>
        <p className="text-sm">
          <span className="text-sunbird-gray-75">{t('userManagement.skillFramework.train.stepOf', { n: shown, total: steps.length })}</span>
          {' · '}
          <span className={LABEL[active!.state]}>{active!.label}</span>
        </p>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-sunbird-gray-e5" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={steps.filter((s) => s.state === 'done').length}>
          <div
            className={cn('h-full rounded-full transition-all', active!.state === 'problem' ? 'bg-sunbird-brick' : 'bg-sunbird-success-green')}
            style={{ width: `${(steps.filter((s) => s.state === 'done').length / steps.length) * 100}%` }}
          />
        </div>
      </div>
    </nav>
  );
}
