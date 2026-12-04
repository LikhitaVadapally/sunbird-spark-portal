import { useAppI18n } from '@/hooks/useAppI18n';
import { Button } from '@/components/common/Button';
import { describeFrameworkError } from './frameworkErrors';

interface PublishStepProps {
  isPending: boolean;
  isSuccess: boolean;
  error: unknown;
  /** What the saved draft changed, for the one-line summary once it's live. */
  saved: { created?: number; updated?: number; retired?: number };
  onPublish: () => void;
  /** Clears this round's results and goes back to download/upload for the same framework. */
  onMakeMoreChanges: () => void;
}

/**
 * Publish, then a short summary of what went live with a way to start the next round. The summary
 * stays until the admin moves on, rather than clearing itself on a timer they might not have read.
 */
export function PublishStep({ isPending, isSuccess, error, saved, onPublish, onMakeMoreChanges }: PublishStepProps) {
  const { t } = useAppI18n();

  if (isSuccess) {
    return (
      <section className="flex flex-col items-start gap-3 rounded-lg border border-sunbird-success-green p-4" data-testid="skill-framework-published">
        <p className="text-sm text-sunbird-success-green" role="status">
          {t('userManagement.skillFramework.publishedSummary', {
            created: saved.created ?? 0,
            updated: saved.updated ?? 0,
            retired: saved.retired ?? 0,
          })}
        </p>
        <Button variant="outline" onClick={onMakeMoreChanges} data-testid="skill-framework-more-changes">
          {t('userManagement.skillFramework.makeMoreChanges')}
        </Button>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-medium text-sm">{t('userManagement.skillFramework.steps.publish')}</h3>
      {/* Publish works straight from Draft, so there is no review hand-off (review|reject) step. */}
      <div>
        <Button disabled={isPending} onClick={onPublish} data-testid="skill-framework-publish">
          {isPending ? t('userManagement.skillFramework.publishing') : t('userManagement.skillFramework.publish')}
        </Button>
      </div>
      {Boolean(error) && <p className="text-sm text-sunbird-brick" role="alert">{describeFrameworkError(error, t)}</p>}
    </section>
  );
}
