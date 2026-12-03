import { useAppI18n } from '@/hooks/useAppI18n';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/common/Dialog';
import { cn } from '@/lib/utils';
import { TERM_SHEET_HEADERS, type FrameworkLevel } from '@/services/CompetencyFrameworkService';

export type HelpSection = 'concepts' | 'columns';

interface FrameworkHelpProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The framework's levels, top to bottom, so every example uses the admin's own level codes. */
  levels: readonly FrameworkLevel[];
  /** Section to scroll to on open. */
  section?: HelpSection;
}

/** One example row per level, each linked to the one above it, in the sheet's column order. */
export function exampleRows(levels: readonly FrameworkLevel[]): string[][] {
  return levels.map((level, i) => {
    const parent = levels[i - 1];
    return [level.code, `${level.name} 1`, `${level.code}1`, parent ? `${parent.code}:${parent.code}1` : '', ''];
  });
}

const h3 = 'text-sm font-semibold text-sunbird-charcoal';
const body = 'text-sm text-sunbird-gray-75';
const cell = 'border border-sunbird-gray-e5 px-2 py-1 text-start align-top';

/**
 * "How does this work?" side drawer for the Skill Framework tab: what a framework, a level and a
 * skill are, then the CSV column by column with an example built from the framework's own levels.
 * A drawer, not a page, so the admin can read it next to the step they're on.
 */
export function FrameworkHelp({ open, onOpenChange, levels, section }: FrameworkHelpProps) {
  const { t, isRTL } = useAppI18n();
  const codes = levels.map((l) => l.code).join(', ');
  const rows = exampleRows(levels);
  const firstLink = rows.find((r) => r[3])?.[3] ?? 'competency:c1';
  const k = (key: string) => `userManagement.skillFramework.help.${key}`;
  const columnHelp: Record<(typeof TERM_SHEET_HEADERS)[number], string> = {
    Category: t(k('columns.category'), { codes }),
    Name: t(k('columns.name')),
    Code: t(k('columns.code')),
    'Associated Terms': t(k('columns.associatedTerms'), { example: firstLink }),
    Description: t(k('columns.description')),
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'top-0 h-full max-h-screen w-full max-w-md translate-x-0 translate-y-0 content-start overflow-y-auto rounded-none sm:rounded-none',
          isRTL ? 'left-0 right-auto' : 'left-auto right-0'
        )}
        onOpenAutoFocus={(e) => {
          if (!section) return;
          e.preventDefault();
          // After the portal mounts, so the target exists.
          requestAnimationFrame(() => document.getElementById(`sf-help-${section}`)?.scrollIntoView({ block: 'start' }));
        }}
        data-testid="skill-framework-help"
      >
        <DialogTitle className="text-base font-semibold">{t(k('title'))}</DialogTitle>
        <DialogDescription className={body}>{t(k('framework'))}</DialogDescription>

        <section id="sf-help-concepts" className="flex flex-col gap-2">
          <h3 className={h3}>{t(k('levelsTitle'))}</h3>
          <p className={body}>{t(k('levelsBody'))}</p>
          <ol className="flex flex-col gap-1" data-testid="skill-framework-help-levels">
            {levels.map((level, i) => (
              <li key={level.code} className="flex items-center gap-2 text-sm" style={{ paddingInlineStart: `${i * 1}rem` }}>
                <span className="text-sunbird-gray-75">{i > 0 ? '↳' : '•'}</span>
                <span className="font-medium">{level.name}</span>
                <code className="rounded bg-sunbird-gray-f3 px-1 text-xs">{level.code}</code>
                {i === levels.length - 1 && (
                  <span className="rounded-full bg-sunbird-theme-tint px-2 text-xs">{t(k('skillsLevel'))}</span>
                )}
              </li>
            ))}
          </ol>
          <h3 className={h3}>{t(k('skillTitle'))}</h3>
          <p className={body}>{t(k('skillBody'))}</p>
        </section>

        <section id="sf-help-columns" className="flex flex-col gap-2">
          <h3 className={h3}>{t(k('columnsTitle'))}</h3>
          <dl className="flex flex-col gap-2" data-testid="skill-framework-help-columns">
            {TERM_SHEET_HEADERS.map((header) => (
              <div key={header}>
                <dt className="text-sm font-medium">{header}</dt>
                <dd className={body}>{columnHelp[header]}</dd>
              </div>
            ))}
          </dl>

          <h3 className={h3}>{t(k('exampleTitle'))}</h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs" data-testid="skill-framework-help-example">
              <thead>
                <tr>{TERM_SHEET_HEADERS.map((h) => <th key={h} className={cn(cell, 'bg-sunbird-gray-f3 font-medium')}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row[2]}>{row.map((value, i) => <td key={i} className={cell}>{value}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className={h3}>{t(k('tipsTitle'))}</h3>
          <ul className={cn(body, 'list-disc ps-5 flex flex-col gap-1')}>
            <li>{t(k('tipStartFromExport'))}</li>
            <li>{t(k('tipTextCodes'))}</li>
            <li>{t(k('tipDryRun'))}</li>
          </ul>
        </section>
      </DialogContent>
    </Dialog>
  );
}
