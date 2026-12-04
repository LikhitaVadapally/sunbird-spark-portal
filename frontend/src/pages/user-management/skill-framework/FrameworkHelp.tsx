import * as DialogPrimitive from '@radix-ui/react-dialog';
import { FiX } from 'react-icons/fi';
import { useAppI18n } from '@/hooks/useAppI18n';
import { DialogOverlay, DialogPortal } from '@/components/common/Dialog';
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

/** One example row per level, each linked to the one above it by name, in the sheet's column order. */
export function exampleRows(levels: readonly FrameworkLevel[]): string[][] {
  return levels.map((level, i) => {
    const parent = levels[i - 1];
    return [level.code, `${level.name} 1`, parent ? `${parent.code}:${parent.name} 1` : '', ''];
  });
}

const h3 = 'text-sm font-semibold text-sunbird-charcoal';
const body = 'text-sm text-sunbird-gray-75';
const cell = 'border border-sunbird-gray-e5 px-2 py-1.5 text-start align-top';

/**
 * "How does this work?" side drawer for the Skill Framework tab: what a framework, a level and a
 * skill are, then the CSV column by column with an example built from the framework's own levels.
 * A drawer, not a page, so the admin can read it next to the step they're on.
 *
 * Built on the Radix primitives rather than the shared DialogContent: that one is a centred modal
 * whose zoom/slide-from-centre animation made the drawer jump in from the middle of the screen.
 */
export function FrameworkHelp({ open, onOpenChange, levels, section }: FrameworkHelpProps) {
  const { t, isRTL } = useAppI18n();
  const codes = levels.map((l) => l.code).join(', ');
  const rows = exampleRows(levels);
  const firstLink = rows.find((r) => r[2])?.[2] ?? 'competency:Competency 1';
  const k = (key: string) => `userManagement.skillFramework.help.${key}`;
  const columnHelp: Record<(typeof TERM_SHEET_HEADERS)[number], string> = {
    Category: t(k('columns.category'), { codes }),
    Name: t(k('columns.name')),
    'Associated Terms': t(k('columns.associatedTerms'), { example: firstLink }),
    Description: t(k('columns.description')),
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay className="bg-black/40 duration-300" />
        <DialogPrimitive.Content
          className={cn(
            'fixed inset-y-0 z-50 flex h-full w-full max-w-lg flex-col bg-background shadow-xl outline-none',
            'duration-300 ease-out data-[state=open]:animate-in data-[state=closed]:animate-out',
            isRTL
              ? 'left-0 border-e data-[state=open]:slide-in-from-left data-[state=closed]:slide-out-to-left'
              : 'right-0 border-s data-[state=open]:slide-in-from-right data-[state=closed]:slide-out-to-right'
          )}
          onOpenAutoFocus={(e) => {
            if (!section) return;
            e.preventDefault();
            // After the portal mounts, so the target exists.
            requestAnimationFrame(() => document.getElementById(`sf-help-${section}`)?.scrollIntoView({ block: 'start' }));
          }}
          data-testid="skill-framework-help"
        >
          <header className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
            <DialogPrimitive.Title className="text-base font-semibold">{t(k('title'))}</DialogPrimitive.Title>
            <DialogPrimitive.Close
              className="rounded-sm p-1 text-sunbird-gray-75 transition-colors hover:text-sunbird-charcoal focus:outline-none focus:ring-2 focus:ring-ring"
              data-testid="skill-framework-help-close"
            >
              <FiX className="h-4 w-4" aria-hidden />
              <span className="sr-only">{t('close')}</span>
            </DialogPrimitive.Close>
          </header>

          {/* min-w-0 lets the example table scroll inside the drawer instead of widening it. */}
          <div className="flex min-w-0 flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
            <DialogPrimitive.Description className={body}>{t(k('framework'))}</DialogPrimitive.Description>

            <section id="sf-help-concepts" className="flex flex-col gap-3 scroll-mt-4">
              <h3 className={h3}>{t(k('levelsTitle'))}</h3>
              <p className={body}>{t(k('levelsBody'))}</p>
              <ol className="flex flex-col gap-1.5 rounded-lg bg-sunbird-gray-f3 p-3" data-testid="skill-framework-help-levels">
                {levels.map((level, i) => (
                  <li key={level.code} className="flex items-center gap-2 text-sm" style={{ paddingInlineStart: `${i}rem` }}>
                    <span className="text-sunbird-gray-75" aria-hidden>{i > 0 ? '↳' : '•'}</span>
                    <span className="font-medium">{level.name}</span>
                    <code className="rounded bg-background px-1 text-xs">{level.code}</code>
                    {i === levels.length - 1 && (
                      <span className="rounded-full bg-sunbird-theme-tint px-2 text-xs">{t(k('skillsLevel'))}</span>
                    )}
                  </li>
                ))}
              </ol>
              <h3 className={h3}>{t(k('skillTitle'))}</h3>
              <p className={body}>{t(k('skillBody'))}</p>
            </section>

            <section id="sf-help-columns" className="flex flex-col gap-3 scroll-mt-4">
              <h3 className={h3}>{t(k('columnsTitle'))}</h3>
              <dl className="flex flex-col gap-3" data-testid="skill-framework-help-columns">
                {TERM_SHEET_HEADERS.map((header) => (
                  <div key={header} className="flex flex-col gap-0.5">
                    <dt className="text-sm font-medium">{header}</dt>
                    <dd className={body}>{columnHelp[header]}</dd>
                  </div>
                ))}
              </dl>

              <h3 className={h3}>{t(k('exampleTitle'))}</h3>
              <div className="min-w-0 overflow-x-auto rounded-lg border border-sunbird-gray-e5">
                <table className="w-full border-collapse text-xs" data-testid="skill-framework-help-example">
                  <thead>
                    <tr>{TERM_SHEET_HEADERS.map((h) => <th key={h} className={cn(cell, 'whitespace-nowrap bg-sunbird-gray-f3 font-medium')}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row[0]}>{row.map((value, i) => <td key={i} className={cell}>{value}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3 className={h3}>{t(k('tipsTitle'))}</h3>
              <ul className={cn(body, 'list-disc ps-5 flex flex-col gap-1.5')}>
                <li>{t(k('tipStartFromExport'))}</li>
                <li>{t(k('tipKeepCodes'))}</li>
                <li>{t(k('tipDryRun'))}</li>
              </ul>
            </section>
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </DialogPrimitive.Root>
  );
}
