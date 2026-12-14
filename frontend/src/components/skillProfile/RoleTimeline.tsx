import { useState } from 'react';
import { FiChevronDown, FiMinus, FiPlus } from 'react-icons/fi';
import { useAppI18n } from '@/hooks/useAppI18n';
import { formatShortDate } from '@/utils/dateUtils';
import { tenureLength, type RoleChangeActor, type RoleTimeline as Timeline } from '@/services/skill/roleHistory';

interface RoleTimelineProps {
  timeline: Timeline;
  roleName: (role: string, frameworkId: string) => string;
  /** Who made a change, worded for the viewer ("You" for a learner, a name for an admin). */
  actorLabel: (by: RoleChangeActor) => string;
  /** Open the goals list from the start (the admin view, where the list is the point). */
  goalsOpen?: boolean;
  testId?: string;
}

/**
 * A learner's roles as a LinkedIn-style "Experience" list - the current one on top, marked
 * Present - followed by the goals (target roles) they added and removed, collapsed by default.
 */
export function RoleTimeline({ timeline, roleName, actorLabel, goalsOpen = false, testId = 'role-timeline' }: Readonly<RoleTimelineProps>) {
  const { t, currentCode } = useAppI18n();
  const [showGoals, setShowGoals] = useState(goalsOpen);
  // "Now" for the current role's length, read once: render must stay pure.
  const [now] = useState(() => Date.now());
  const date = (ms: number) => formatShortDate(ms, currentCode);

  const duration = (from: number, to: number) => {
    const { days, years, months } = tenureLength(from, to);
    if (days) return t('skillProfile.roleHistory.days', { count: days });
    return [
      years ? t('skillProfile.roleHistory.years', { count: years }) : '',
      months ? t('skillProfile.roleHistory.months', { count: months }) : '',
    ]
      .filter(Boolean)
      .join(' ');
  };

  return (
    <div className="flex flex-col gap-5" data-testid={testId}>
      {timeline.tenures.length === 0 ? (
        <p className="text-sm text-sunbird-gray-75" data-testid={`${testId}-no-role`}>
          {t('skillProfile.roleHistory.noRole')}
        </p>
      ) : (
        <ol className="flex flex-col">
          {timeline.tenures.map((tenure, i) => {
            const current = tenure.to === undefined;
            const last = i === timeline.tenures.length - 1;
            const start = tenure.heldBeforeHistory
              ? t('skillProfile.roleHistory.heldBefore', { date: date(tenure.from) })
              : date(tenure.from);
            const end = current ? t('skillProfile.roleHistory.present') : date(tenure.to as number);
            const by = actorLabel(tenure.by);
            return (
              <li key={`${tenure.frameworkId}-${tenure.role}-${tenure.from}`} className="flex gap-3" data-testid={`${testId}-tenure`}>
                <div className="flex flex-col items-center pt-1.5" aria-hidden="true">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${current ? 'bg-sunbird-brick' : 'border-2 border-sunbird-gray-75 bg-surface'}`}
                  />
                  {!last && <span className="mt-1 w-0.5 flex-1 rounded-full bg-sunbird-gray-d0" />}
                </div>
                <div className={`flex flex-1 flex-col gap-0.5 ${last ? '' : 'pb-5'}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{roleName(tenure.role, tenure.frameworkId)}</span>
                    {current && (
                      <span className="rounded-full bg-sunbird-brick/10 px-2 py-0.5 text-xs font-medium text-sunbird-brick">
                        {t('skillProfile.roleHistory.current')}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-sunbird-gray-75">
                    {start} – {end}
                    {!tenure.heldBeforeHistory && ` · ${duration(tenure.from, tenure.to ?? now)}`}
                  </span>
                  {by && (
                    <span className="text-xs text-sunbird-gray-75">{t('skillProfile.roleHistory.assignedBy', { who: by })}</span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {timeline.goals.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-sunbird-gray-e5 pt-4">
          <button
            type="button"
            onClick={() => setShowGoals((v) => !v)}
            aria-expanded={showGoals}
            className="flex items-center justify-between text-sm font-semibold text-foreground"
            data-testid={`${testId}-goals-toggle`}
          >
            {t('skillProfile.roleHistory.goalsTitle', { count: timeline.goals.length })}
            <FiChevronDown className={`h-4 w-4 transition-transform ${showGoals ? 'rotate-180' : ''}`} />
          </button>
          {showGoals && (
            <ul className="flex flex-col gap-2" data-testid={`${testId}-goals`}>
              {timeline.goals.map((g, i) => {
                const by = actorLabel(g.by);
                return (
                  <li key={`${g.on}-${g.frameworkId}-${g.role}-${i}`} className="flex items-start gap-2 text-sm">
                    {g.change === 'added' ? (
                      <FiPlus className="mt-0.5 h-4 w-4 shrink-0 text-sunbird-green" aria-hidden="true" />
                    ) : (
                      <FiMinus className="mt-0.5 h-4 w-4 shrink-0 text-sunbird-gray-75" aria-hidden="true" />
                    )}
                    <div className="flex flex-1 flex-col">
                      <span className="text-foreground">
                        {t(g.change === 'added' ? 'skillProfile.roleHistory.goalAdded' : 'skillProfile.roleHistory.goalRemoved', {
                          role: roleName(g.role, g.frameworkId),
                        })}
                      </span>
                      <span className="text-xs text-sunbird-gray-75">
                        {date(g.on)}
                        {by && ` · ${by}`}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
