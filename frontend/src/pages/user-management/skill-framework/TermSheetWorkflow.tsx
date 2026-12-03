import { useEffect, useState } from 'react';
import { useAppI18n } from '@/hooks/useAppI18n';
import { Button } from '@/components/common/Button';
import {
  useCommitTermSheet,
  useDownloadTermSheet,
  usePublishCompetencyFramework,
  useValidateTermSheet,
} from '@/hooks/useCompetencyFrameworkAdmin';
import { buildBlankTermSheet } from '@/services/CompetencyFrameworkService';
import { TermSheetReport } from './TermSheetReport';
import { CommitConfirm } from './CommitConfirm';
import { describeFrameworkError } from './frameworkErrors';
import type { WorkflowProgress } from './workflowSteps';

interface TermSheetWorkflowProps {
  frameworkId: string;
  /** The framework has no skills yet, so there is nothing to export: only the blank template is offered. */
  isEmpty?: boolean;
  /** The framework's level codes, top to bottom: the values a sheet's Category column may use. */
  categoryCodes: readonly string[];
  /** Blocked statuses (Review/Processing) get a banner; the server rejects the upload anyway. */
  editBlocked: boolean;
  /** Reports how far the admin has got, for the step train above. */
  onProgress?: (progress: WorkflowProgress) => void;
  /** Opens the help drawer at the column guide. */
  onOpenColumnHelp?: () => void;
}

const stepTitle = 'font-medium text-sm';

const saveBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
};

const saveBlankTemplate = (frameworkId: string) =>
  saveBlob(new Blob([buildBlankTermSheet()], { type: 'text/csv;charset=utf-8;' }), `${frameworkId}-skills.csv`);

/**
 * Saves the exported CSV in one click: fetch it from cloud storage and save it as a file, with no
 * new tab. Resolves false if the fetch fails (e.g. the bucket does not allow CORS), so the caller
 * can fall back to a plain link.
 */
const saveExport = async (url: string, frameworkId: string): Promise<boolean> => {
  try {
    const res = await fetch(url);
    if (!res.ok) return false;
    saveBlob(await res.blob(), `${frameworkId}-skills.csv`);
    return true;
  } catch {
    return false;
  }
};

/**
 * The five steps after a framework is picked: download -> (edit offline) -> upload and validate
 * (dry run) -> review and commit -> publish. Skills only; roles are authored on the Competency
 * Role tab.
 */
export function TermSheetWorkflow({
  frameworkId, isEmpty = false, categoryCodes, editBlocked, onProgress, onOpenColumnHelp,
}: TermSheetWorkflowProps) {
  const { t } = useAppI18n();
  const download = useDownloadTermSheet();
  const validate = useValidateTermSheet();
  const commit = useCommitTermSheet();
  const publish = usePublishCompetencyFramework();
  const [file, setFile] = useState<File | null>(null);
  // The export URL to offer as a link, set only when saving it directly failed.
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  // The blank template is built in the browser, so no mutation records that it was saved.
  const [templateSaved, setTemplateSaved] = useState(false);

  useEffect(() => {
    // Keyed on submittedAt too, so a second click saves again even if the URL is unchanged.
    const url = download.isSuccess ? download.data : undefined;
    if (!url) return;
    let cancelled = false;
    setFallbackUrl(null);
    // saveExport never rejects (it resolves false on failure), so there is nothing to catch.
    void saveExport(url, frameworkId).then((saved) => {
      if (!cancelled && !saved) setFallbackUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [download.isSuccess, download.data, download.submittedAt, frameworkId]);

  const report = validate.data;
  const committed = commit.data?.committed === true;

  const progress: WorkflowProgress = {
    downloaded: templateSaved || download.isSuccess,
    fileChosen: file !== null,
    checkFailed: Boolean(validate.error) || report?.valid === false,
    checkPassed: report?.valid === true,
    saveFailed: Boolean(commit.error) || (commit.data !== undefined && !committed),
    saved: committed,
    publishFailed: Boolean(publish.error),
    published: publish.isSuccess,
  };
  const progressKey = JSON.stringify(progress);
  useEffect(() => {
    onProgress?.(progress);
  // Keyed on the values: `progress` is a new object every render.
  }, [progressKey]);

  const chooseFile = (next: File | null) => {
    // A new file invalidates every result computed from the old one.
    setFile(next);
    validate.reset();
    commit.reset();
    publish.reset();
  };

  const runValidate = () => {
    if (!file) return;
    commit.reset();
    validate.mutate({ frameworkId, file });
  };

  return (
    <div className="flex flex-col gap-6" data-testid="skill-framework-workflow">
      {editBlocked && (
        <p className="rounded-lg border border-sunbird-brick p-3 text-sm text-sunbird-brick" role="alert" data-testid="skill-framework-blocked">
          {t('userManagement.skillFramework.errors.editBlocked')}
        </p>
      )}

      <section id="sf-step-download" className="flex flex-col gap-2">
        <h3 className={stepTitle}>{t(isEmpty ? 'userManagement.skillFramework.steps.downloadTemplate' : 'userManagement.skillFramework.steps.download')}</h3>
        <p className="text-sm text-sunbird-gray-75">{isEmpty ? t('userManagement.skillFramework.templateHint', { categories: categoryCodes.join(', ') }) : t('userManagement.skillFramework.downloadHint', { categories: categoryCodes.join(', ') })}</p>
        <div className="flex flex-wrap gap-2">
          {!isEmpty && (
            <Button variant="outline" disabled={download.isPending} onClick={() => download.mutate(frameworkId)} data-testid="skill-framework-download">
              {download.isPending ? t('userManagement.skillFramework.preparing') : t('userManagement.skillFramework.downloadCurrent')}
            </Button>
          )}
          {/* Only for an empty framework: a sheet built from the blank template would retire every existing skill it leaves out. */}
          {isEmpty && (
            <Button variant="outline" onClick={() => { saveBlankTemplate(frameworkId); setTemplateSaved(true); }} data-testid="skill-framework-template">
              {t('userManagement.skillFramework.downloadTemplate')}
            </Button>
          )}
        </div>
        {/* Fallback when the file can't be fetched directly: a link (not window.open after an await) avoids popup blockers. */}
        {fallbackUrl && (
          <a className="text-sm underline text-sunbird-theme-accent" href={fallbackUrl} target="_blank" rel="noopener noreferrer" data-testid="skill-framework-download-link">
            {t('userManagement.skillFramework.downloadReady')}
          </a>
        )}
        {download.error && <p className="text-sm text-sunbird-brick" role="alert">{describeFrameworkError(download.error, t)}</p>}
        {onOpenColumnHelp && (
          <button type="button" className="self-start text-sm underline text-sunbird-theme-accent" onClick={onOpenColumnHelp} data-testid="skill-framework-column-help">
            {t('userManagement.skillFramework.help.columnGuideLink')}
          </button>
        )}
      </section>

      <section id="sf-step-check" className="flex flex-col gap-2">
        <h3 className={stepTitle}>{t('userManagement.skillFramework.steps.upload')}</h3>
        <input
          type="file"
          accept=".csv,text/csv"
          className="text-sm"
          onChange={(e) => chooseFile(e.target.files?.[0] ?? null)}
          data-testid="skill-framework-file"
        />
        <div>
          <Button disabled={!file || editBlocked || validate.isPending} onClick={runValidate} data-testid="skill-framework-validate">
            {validate.isPending ? t('userManagement.skillFramework.validating') : t('userManagement.skillFramework.validate')}
          </Button>
        </div>
        {validate.error && <p className="text-sm text-sunbird-brick" role="alert" data-testid="skill-framework-validate-error">{describeFrameworkError(validate.error, t)}</p>}
      </section>

      {report && (
        <section id="sf-step-review" className="flex flex-col gap-3">
          <h3 className={stepTitle}>{t('userManagement.skillFramework.steps.review')}</h3>
          <p className={`text-sm ${report.valid ? 'text-sunbird-gray-75' : 'text-sunbird-brick'}`} data-testid="skill-framework-validity">
            {report.valid ? t('userManagement.skillFramework.validNoWrites') : t('userManagement.skillFramework.invalid')}
          </p>
          <TermSheetReport
            testId="skill-framework-report"
            counts={[
              ['toCreate', report.summary.toCreate],
              ['toUpdate', report.summary.toUpdate],
              ['toRetire', report.summary.toRetire],
              ['errors', report.summary.errors],
            ]}
            rows={report.rows ?? []}
            fileWarnings={report.fileWarnings}
          />
          {report.valid && file && !committed && (
            <CommitConfirm
              key={`${file.name}-${file.lastModified}`}
              summary={report.summary}
              fileName={file.name}
              isPending={commit.isPending}
              onCommit={() => commit.mutate({ frameworkId, file })}
            />
          )}
        </section>
      )}

      {commit.error && <p className="text-sm text-sunbird-brick" role="alert">{describeFrameworkError(commit.error, t)}</p>}
      {commit.data && (
        <section id="sf-step-save" className="flex flex-col gap-3" data-testid="skill-framework-commit-result">
          <h3 className={stepTitle}>{t('userManagement.skillFramework.steps.commit')}</h3>
          <p className={`text-sm ${committed ? 'text-sunbird-success-green' : 'text-sunbird-brick'}`}>
            {committed
              ? t('userManagement.skillFramework.committed')
              : commit.data.errCode === 'ERR_COMMIT_FAILED' || commit.data.errCode === 'ERR_ASSOCIATE_FAILED'
                ? t('userManagement.skillFramework.commitPartial')
                : t('userManagement.skillFramework.commitRejected')}
          </p>
          <TermSheetReport
            testId="skill-framework-commit-report"
            counts={committed
              ? [['created', commit.data.summary.created], ['updated', commit.data.summary.updated], ['retired', commit.data.summary.retired]]
              : [['errors', commit.data.summary.errors], ['warnings', commit.data.summary.warnings]]}
            rows={commit.data.rows ?? []}
            fileWarnings={commit.data.fileWarnings}
          />
        </section>
      )}

      {committed && (
        <section className="flex flex-col gap-2">
          <h3 className={stepTitle}>{t('userManagement.skillFramework.steps.publish')}</h3>
          {/* Publish works straight from Draft, so there is no review hand-off (review|reject) step. */}
          <div>
            <Button disabled={publish.isPending || publish.isSuccess} onClick={() => publish.mutate(frameworkId)} data-testid="skill-framework-publish">
              {publish.isPending ? t('userManagement.skillFramework.publishing') : t('userManagement.skillFramework.publish')}
            </Button>
          </div>
          {publish.isSuccess && <p className="text-sm text-sunbird-success-green" data-testid="skill-framework-published">{t('userManagement.skillFramework.published')}</p>}
          {publish.error && <p className="text-sm text-sunbird-brick" role="alert">{describeFrameworkError(publish.error, t)}</p>}
        </section>
      )}
    </div>
  );
}
