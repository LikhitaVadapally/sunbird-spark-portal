import { useMemo } from 'react';
import { useAppI18n } from '@/hooks/useAppI18n';
import { useUserNames, useUserRoleHistory } from '@/hooks/useRoleHistory';
import { useSkillFrameworks } from '@/hooks/useSkillProfile';
import { RoleTimeline } from '@/components/skillProfile/RoleTimeline';
import type { RoleChangeActor } from '@/services/skill/roleHistory';

interface LearnerRoleHistoryProps {
  learnerId: string;
}

/**
 * The learner's roles so far, under the Assign form: what they hold now and what they held before,
 * so an admin sees what an assignment replaces. Refreshed by `useAssignRole` after each assign.
 *
 * Admins who made a change are shown by name (one user search for all of them), else "Admin".
 */
export function LearnerRoleHistory({ learnerId }: Readonly<LearnerRoleHistoryProps>) {
  const { t } = useAppI18n();
  const { timeline, isLoading, isError, refetch } = useUserRoleHistory(learnerId);
  const { metas } = useSkillFrameworks(timeline?.frameworkIds ?? []);
  const roleName = (role: string, frameworkId: string) => metas[frameworkId]?.roleNames[role] ?? role;

  const adminIds = useMemo(() => {
    const ids = [...(timeline?.tenures ?? []), ...(timeline?.goals ?? [])]
      .map((x) => (x.by.kind === 'admin' ? x.by.userId : ''))
      .filter(Boolean);
    return [...new Set(ids)];
  }, [timeline]);
  const names = useUserNames(adminIds);

  const actorLabel = (by: RoleChangeActor) => {
    switch (by.kind) {
      case 'learner':
        return t('userManagement.competencyRole.history.byLearner');
      case 'admin':
        return names[by.userId] ?? t('userManagement.competencyRole.history.byAdmin');
      case 'hrSystem':
        return t('skillProfile.roleHistory.byHrSystem');
      default:
        return '';
    }
  };

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-sunbird-gray-e5 p-4" data-testid="learner-role-history">
      <h3 className="text-sm font-semibold text-foreground">{t('userManagement.competencyRole.history.heading')}</h3>
      {isLoading && <p className="text-sm text-sunbird-gray-75">{t('loading')}</p>}
      {isError && (
        <div className="flex items-center justify-between gap-3 text-sm" role="alert" data-testid="learner-role-history-error">
          <span>{t('skillProfile.roleHistory.loadError')}</span>
          <button type="button" onClick={refetch} className="font-medium text-sunbird-brick hover:underline">
            {t('retry')}
          </button>
        </div>
      )}
      {timeline && (
        <RoleTimeline timeline={timeline} roleName={roleName} actorLabel={actorLabel} goalsOpen testId="learner-role-timeline" />
      )}
    </section>
  );
}
