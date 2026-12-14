import { useState } from 'react';
import { FiChevronLeft, FiPlus } from 'react-icons/fi';
import { useAppI18n } from '@/hooks/useAppI18n';
import useDebounce from '@/hooks/useDebounce';
import { useFrameworkNames, useLearnerFrameworkSearch } from '@/hooks/useLearnerFrameworks';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/common/Dialog';
import { targetCounts } from '@/services/skill/roleReadiness';
import type { FrameworkOption } from '@/services/skill/learnerFrameworks';
import type { SkillGap } from '@/types/skillServiceTypes';
import { FrameworkList } from './FrameworkList';
import { TargetRoleList } from './TargetRoleList';

interface TargetRolePickerProps {
  gap: SkillGap | undefined;
  /** Where the picker opens: the current role's framework, else the one the learner has most skills in. */
  homeFrameworkId?: string;
  onAdd: (frameworkId: string, code: string) => void;
  disabled?: boolean;
}

/**
 * "Add a target role" from any of the org's frameworks (lern stores targets per framework).
 *
 * Two searchable steps - framework, then role - rather than one list of every role: listing all
 * roles would take a `role/list` per framework, which does not scale to an org with many. On a
 * wide screen both steps show side by side; on a narrow one they show one at a time.
 */
export function TargetRolePicker({ gap, homeFrameworkId, onAdd, disabled }: Readonly<TargetRolePickerProps>) {
  const { t } = useAppI18n();
  const k = (key: string) => `skillProfile.targetPicker.${key}`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string>();
  const [showRoles, setShowRoles] = useState(false);
  const searchFor = useDebounce(query, 300);
  const { frameworks, isLoading, isError } = useLearnerFrameworkSearch(searchFor, open);
  const nameOf = useFrameworkNames(homeFrameworkId ? [homeFrameworkId] : []);

  // The current role's framework is pinned first while nothing is searched.
  let list: FrameworkOption[] = frameworks;
  if (homeFrameworkId && !searchFor.trim()) {
    const home = frameworks.find((f) => f.id === homeFrameworkId) ?? { id: homeFrameworkId, name: nameOf(homeFrameworkId) };
    list = [home, ...frameworks.filter((f) => f.id !== homeFrameworkId)];
  }
  // One framework in the org: there is nothing to choose, so go straight to its roles.
  const onlyOne = !searchFor.trim() && !isLoading && list.length === 1 ? list[0]?.id : undefined;
  const selected = picked ?? onlyOne ?? homeFrameworkId ?? list[0]?.id;
  const rolesVisible = showRoles || Boolean(onlyOne);
  const selectedName = list.find((f) => f.id === selected)?.name ?? (selected ? nameOf(selected) : '');

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setQuery('');
      setPicked(undefined);
      setShowRoles(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        className="flex shrink-0 items-center gap-1.5 rounded-full border border-sunbird-brick bg-sunbird-brick/5 px-4 py-1.5 text-sm font-medium text-sunbird-brick transition-colors hover:bg-sunbird-brick/10 disabled:opacity-50"
        data-testid="add-target-role"
      >
        <FiPlus className="h-4 w-4" aria-hidden="true" />
        {t('skillProfile.addTarget')}
      </button>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="flex h-[85vh] max-h-[40rem] flex-col sm:max-w-3xl" data-testid="target-picker">
          <DialogHeader>
            <DialogTitle>{t('skillProfile.addTarget')}</DialogTitle>
            <DialogDescription>{t(k('subtitle'))}</DialogDescription>
          </DialogHeader>
          <div className="grid min-h-0 flex-1 gap-4 sm:grid-cols-[2fr_3fr]">
            <div className={`min-h-0 flex-col ${rolesVisible ? 'hidden sm:flex' : 'flex'}`}>
              <FrameworkList
                frameworks={list}
                query={query}
                onQuery={setQuery}
                selected={selected}
                onSelect={(id) => {
                  setPicked(id);
                  setShowRoles(true);
                }}
                homeId={homeFrameworkId}
                targetCounts={targetCounts(gap)}
                isLoading={isLoading}
                isError={isError}
              />
            </div>
            <div className={`min-h-0 flex-col gap-2 ${rolesVisible ? 'flex' : 'hidden sm:flex'}`}>
              {selected ? (
                <>
                  <div className="flex items-center gap-2">
                    {!onlyOne && (
                      <button
                        type="button"
                        onClick={() => setShowRoles(false)}
                        className="flex items-center text-sm text-sunbird-brick sm:hidden"
                        data-testid="target-picker-back"
                      >
                        <FiChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                        {t(k('back'))}
                      </button>
                    )}
                    <h3 className="truncate text-sm font-semibold text-foreground">{t(k('roles'), { framework: selectedName })}</h3>
                  </div>
                  <TargetRoleList
                    key={selected}
                    frameworkId={selected}
                    added={new Set((gap?.targets ?? []).filter((x) => x.frameworkId === selected).map((x) => x.role))}
                    currentRole={gap?.current?.frameworkId === selected ? gap.current.role : undefined}
                    onPick={(code) => {
                      onAdd(selected, code);
                      close(false);
                    }}
                    disabled={disabled}
                  />
                </>
              ) : (
                <p className="text-sm text-sunbird-gray-75">{t(k('pickFramework'))}</p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
