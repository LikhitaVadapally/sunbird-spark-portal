import { useState } from 'react';
import { useAppI18n } from '@/hooks/useAppI18n';
import { formatShortDate } from '@/utils/dateUtils';
import { tenureLength, type RoleChangeActor, type RoleTimeline as Timeline } from '@/services/skill/roleHistory';

interface RoleTimelineProps {
  timeline: Timeline;
  roleName: (role: string, frameworkId: string) => string;
  /** Who made a change, worded for the viewer ("You" for a learner, a name for an admin). */
  actorLabel: (by: RoleChangeActor) => string;
  testId?: string;
}

/**
 * A learner's roles as a LinkedIn-style "Experience" list - the current one on top, marked
 * Present.
 */
export function RoleTimeline({ timeline, roleName, actorLabel, testId = 'role-timeline' }: Readonly<RoleTimelineProps>) {
  const { t, currentCode } = useAppI18n();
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

    </div>
  );
}
