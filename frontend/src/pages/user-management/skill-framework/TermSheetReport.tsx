import { useAppI18n } from '@/hooks/useAppI18n';
import type { TermIssue, TermRowOutcome } from '@/services/CompetencyFrameworkService';

interface TermSheetReportProps {
  /** Summary counts to show, in order; keys are i18n suffixes under skillFramework.summary. */
  counts: Array<[string, number | undefined]>;
  /** Leave out to show the counts alone, e.g. after a save, when the rows were already listed at validate. */
  rows?: TermRowOutcome[];
  fileWarnings?: TermIssue[];
  /** Level code -> display name, so a row reads "Skill" rather than "skill". */
  levelNames?: Readonly<Record<string, string>>;
  testId: string;
}

const isFailed = (row: TermRowOutcome) => row.status === 'FAILED' || Boolean(row.errCode);

const actionKey: Record<TermRowOutcome['rowType'], string> = { create: 'create', update: 'update', unchanged: 'unchanged' };

/**
 * Per-row outcome of a validate or commit, by level and name: codes are an internal detail the
 * admin never types. Knowlg returns the rows that add or change something plus any row with an
 * error or warning; errors are listed first, since they block the save and warnings do not.
 */
export function TermSheetReport({ counts, rows = [], fileWarnings = [], levelNames = {}, testId }: TermSheetReportProps) {
  const { t } = useAppI18n();
  const sorted = [...rows].sort((a, b) => Number(isFailed(b)) - Number(isFailed(a)) || a.index - b.index);

  return (
    <div className="flex flex-col gap-3" data-testid={testId}>
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
        {counts.map(([key, value]) => (
          <div key={key} className="rounded-lg border border-border px-3 py-2">
            <dt className="text-sunbird-gray-75">{t(`userManagement.skillFramework.summary.${key}`)}</dt>
            <dd className="text-lg font-semibold" data-testid={`${testId}-${key}`}>{value ?? 0}</dd>
          </div>
        ))}
      </dl>

      {fileWarnings.length > 0 && (
        <ul className="text-sm text-sunbird-gray-75 list-disc ps-5" data-testid={`${testId}-file-warnings`}>
          {fileWarnings.map((w, i) => <li key={`${w.code}-${i}`}>{w.msg}</li>)}
        </ul>
      )}

      {sorted.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-start text-sunbird-gray-75">
                <th className="py-1 pe-3 text-start font-medium">{t('userManagement.skillFramework.report.row')}</th>
                <th className="py-1 pe-3 text-start font-medium">{t('userManagement.skillFramework.report.level')}</th>
                <th className="py-1 pe-3 text-start font-medium">{t('userManagement.skillFramework.report.name')}</th>
                <th className="py-1 pe-3 text-start font-medium">{t('userManagement.skillFramework.report.action')}</th>
                <th className="py-1 text-start font-medium">{t('userManagement.skillFramework.report.details')}</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((row) => (
                <tr key={row.index} className="border-t border-border align-top" data-testid={`${testId}-row`}>
                  {/* index counts non-blank data rows from 0, so this is the data row number with blank rows skipped */}
                  <td className="py-1.5 pe-3">{row.index + 1}</td>
                  <td className="py-1.5 pe-3 whitespace-nowrap">{levelNames[row.category] ?? row.category}</td>
                  {/* Older Knowlg builds don't send name; the code is the only label they have. */}
                  <td className="py-1.5 pe-3">{row.name || row.code}</td>
                  <td className="py-1.5 pe-3 whitespace-nowrap">{t(`userManagement.skillFramework.report.${actionKey[row.rowType] ?? 'create'}`)}</td>
                  <td className="py-1.5">
                    {isFailed(row) && (
                      <p className="text-sunbird-brick">{row.errMsg || row.errCode}</p>
                    )}
                    {(row.warnings ?? []).map((w, i) => (
                      <p key={`${w.code}-${i}`} className="text-sunbird-gray-75">{w.msg}</p>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
