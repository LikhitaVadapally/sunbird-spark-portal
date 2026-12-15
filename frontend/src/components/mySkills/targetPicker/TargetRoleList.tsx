import { useMemo, useState } from 'react';
import { FiPlus, FiSearch } from 'react-icons/fi';
import { useAppI18n } from '@/hooks/useAppI18n';
import { useSkillFrameworks } from '@/hooks/useSkillProfile';

interface TargetRoleListProps {
  frameworkId: string;
  /** Role codes the learner already targets in this framework. */
  added: Set<string>;
  /** The learner's current role, when it is in this framework. */
  currentRole?: string;
  onPick: (code: string) => void;
  disabled?: boolean;
}

/**
 * Step 2 of the target picker: one framework's live roles, filtered as the learner types. A
 * framework's roles come in one `role/list`, so the filter runs in the browser.
 */
export function TargetRoleList({ frameworkId, added, currentRole, onPick, disabled }: Readonly<TargetRoleListProps>) {
  const { t } = useAppI18n();
  const k = (key: string) => `skillProfile.targetPicker.${key}`;
  const [query, setQuery] = useState('');
  const { metas, isLoading, isError } = useSkillFrameworks([frameworkId]);
  const meta = metas[frameworkId];

  const roles = useMemo(() => {
    const all = (meta?.roleCodes ?? []).map((code) => ({
      code,
      name: meta?.roleNames[code] ?? code,
      skills: meta?.roles[code]?.length ?? 0,
    }));
    const q = query.trim().toLowerCase();
    return all
      .filter((r) => !q || r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [meta, query]);

  let body;
  if (isError && !meta) {
    body = (
      <p className="px-3 py-2 text-sm text-sunbird-brick" role="alert">
        {t(k('rolesLoadError'))}
      </p>
    );
  } else if (isLoading && !meta) {
    body = <p className="px-3 py-2 text-sm text-sunbird-gray-75">{t('loading')}</p>;
  } else if ((meta?.roleCodes.length ?? 0) === 0) {
    body = <p className="px-3 py-2 text-sm text-sunbird-gray-75" data-testid="target-picker-no-roles">{t(k('noRoles'))}</p>;
  } else if (roles.length === 0) {
    body = <p className="px-3 py-2 text-sm text-sunbird-gray-75">{t(k('noRoleMatch'))}</p>;
  } else {
    body = (
      <ul className="flex flex-col" data-testid="target-picker-roles">
        {roles.map((r) => {
          let state = '';
          if (r.code === currentRole) state = t(k('current'));
          else if (added.has(r.code)) state = t(k('added'));
          return (
            <li key={r.code}>
              <button
                type="button"
                onClick={() => onPick(r.code)}
                disabled={Boolean(state) || disabled}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm hover:bg-sunbird-ivory disabled:cursor-default disabled:hover:bg-transparent"
                data-testid={`target-picker-role-${r.code}`}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className={`truncate font-medium ${state ? 'text-sunbird-gray-75' : 'text-foreground'}`}>{r.name}</span>
                  <span className="text-xs text-sunbird-gray-75">{t(k('skillCount'), { count: r.skills })}</span>
                </span>
                {state ? (
                  <span className="shrink-0 rounded-full bg-sunbird-gray-e5 px-2 py-0.5 text-xs text-sunbird-gray-75">{state}</span>
                ) : (
                  <FiPlus className="h-4 w-4 shrink-0 text-sunbird-brick" aria-hidden="true" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <label className="flex items-center gap-2 rounded-lg border border-sunbird-gray-e5 px-3 py-2 text-sm">
        <FiSearch className="h-4 w-4 shrink-0 text-sunbird-gray-75" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t(k('searchRoles'))}
          aria-label={t(k('searchRoles'))}
          className="w-full bg-transparent outline-none"
          data-testid="target-picker-role-search"
        />
      </label>
      <div className="min-h-0 flex-1 overflow-y-auto">{body}</div>
    </div>
  );
}
