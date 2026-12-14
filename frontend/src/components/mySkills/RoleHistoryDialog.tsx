import { useMemo, useState } from 'react';
import { FiArrowRight, FiClock } from 'react-icons/fi';
import { useAppI18n } from '@/hooks/useAppI18n';
import { useRoleHistory } from '@/hooks/useRoleHistory';
import { useSkillFrameworks } from '@/hooks/useSkillProfile';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/common/Dialog';
import { RoleTimeline } from '@/components/skillProfile/RoleTimeline';
import type { RoleChangeActor } from '@/services/skill/roleHistory';
import { formatShortDate } from '@/utils/dateUtils';

/**
 * "View role history" at the foot of the Current role card on My Skills: the roles the learner
 * has held. Target roles (goals) are left out: the learner changes those at will, so their history
 * says little. The history loads with the page, so the footer can say since
 * when the current role has been held.
 *
 * Who made a change is worded without names - a learner may not be allowed to search users, and
 * the person behind an assignment matters less to them than that it came from their organisation.
 */
export function RoleHistoryDialog() {
  const { t, currentCode } = useAppI18n();
  const [open, setOpen] = useState(false);
  const { timeline, isLoading, isError, refetch } = useRoleHistory();
  const roles = useMemo(() => (timeline ? { ...timeline, goals: [] } : undefined), [timeline]);
  const { metas } = useSkillFrameworks(timeline?.frameworkIds ?? []);
  // role/list names retired roles too, so an old role still reads as a name.
  const roleName = (role: string, frameworkId: string) => metas[frameworkId]?.roleNames[role] ?? role;

  // Only a tenure that started inside the history has a real start date.
  const current = timeline?.tenures[0];
  const since =
    current && current.to === undefined && !current.heldBeforeHistory ? formatShortDate(current.from, currentCode) : undefined;

  const actorLabel = (by: RoleChangeActor) => {
    switch (by.kind) {
      case 'admin':
        return t('skillProfile.roleHistory.byOrganisation');
      case 'hrSystem':
        return t('skillProfile.roleHistory.byHrSystem');
      default:
        return '';
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {since && (
          <span className="flex items-center gap-1 text-sunbird-gray-75" data-testid="role-history-since">
            <FiClock className="h-3.5 w-3.5" aria-hidden="true" />
            {t('skillProfile.roleHistory.since', { date: since })}
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="ml-auto flex shrink-0 items-center gap-1 font-medium text-sunbird-brick hover:underline"
          data-testid="role-history-open"
        >
          {t('skillProfile.roleHistory.view')}
          <FiArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
        </button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg" data-testid="role-history-dialog">
          <DialogHeader>
            <DialogTitle>{t('skillProfile.roleHistory.title')}</DialogTitle>
            <DialogDescription>{t('skillProfile.roleHistory.subtitle')}</DialogDescription>
          </DialogHeader>
          {isLoading && <p className="text-sm text-sunbird-gray-75">{t('loading')}</p>}
          {isError && (
            <div className="flex items-center justify-between gap-3 text-sm" role="alert" data-testid="role-history-error">
              <span>{t('skillProfile.roleHistory.loadError')}</span>
              <button type="button" onClick={refetch} className="font-medium text-sunbird-brick hover:underline">
                {t('retry')}
              </button>
            </div>
          )}
          {roles && <RoleTimeline timeline={roles} roleName={roleName} actorLabel={actorLabel} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
