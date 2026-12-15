import { useState } from 'react';
import { FiChevronDown, FiSearch } from 'react-icons/fi';
import { useAppI18n } from '@/hooks/useAppI18n';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/common/Popover';

interface RolePickerProps {
  roles: string[];
  selected?: string;
  roleName: (code: string) => string;
  /** Each role's framework: shown in the dropdown, and on pills whose role names clash. */
  detail?: (code: string) => string;
  onSelect: (code: string) => void;
  label: string;
}

/** Past this many roles the pills wrap into a wall, so a searchable dropdown takes over. */
export const MAX_ROLE_TABS = 4;

/**
 * Role selector: a pill group, matching `MySkillsControls`' tab group, for a handful of roles; a
 * searchable dropdown once targets from many frameworks add up.
 *
 * Only roles the learner can act on are passed in (the gap's actionable roles): a role that
 * requires no skills would report 100% readiness for everyone.
 */
export function RolePicker({ roles, selected, roleName, detail, onSelect, label }: Readonly<RolePickerProps>) {
  if (roles.length === 0) return null;
  if (roles.length > MAX_ROLE_TABS) {
    return <RoleDropdown roles={roles} selected={selected} roleName={roleName} detail={detail} onSelect={onSelect} label={label} />;
  }

  // Roles from different frameworks can share a name; only then does a pill name its framework.
  const names = roles.map(roleName);
  const tabLabel = (code: string) => {
    const name = roleName(code);
    const clash = names.filter((n) => n === name).length > 1;
    return clash ? [name, detail?.(code)].filter(Boolean).join(' · ') : name;
  };

  return (
    <div className="flex flex-col gap-2" data-testid="role-picker">
      <span className="text-xs font-medium text-sunbird-gray-75">{label}</span>
      <div className="flex flex-wrap gap-1 rounded-lg bg-sunbird-ivory p-1" role="tablist">
        {roles.map((code) => {
          const isActive = code === selected;
          return (
            <button
              key={code}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelect(code)}
              data-testid={`role-option-${code}`}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                isActive ? 'bg-white text-sunbird-brick shadow-sunbird-sm' : 'text-sunbird-gray-75 hover:text-foreground'
              }`}
            >
              {tabLabel(code)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RoleDropdown({ roles, selected, roleName, detail, onSelect, label }: Readonly<RolePickerProps>) {
  const { t } = useAppI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const shown = roles.filter((code) => !q || `${roleName(code)} ${detail?.(code) ?? ''}`.toLowerCase().includes(q));
  const line = (code: string) => [roleName(code), detail?.(code)].filter(Boolean).join(' · ');

  return (
    <div className="flex flex-col gap-2" data-testid="role-picker">
      <span className="text-xs font-medium text-sunbird-gray-75">{label}</span>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery('');
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex w-full max-w-md items-center justify-between gap-2 rounded-lg border border-sunbird-gray-e5 bg-surface px-3 py-2 text-start text-sm"
            data-testid="role-picker-dropdown"
          >
            <span className="truncate">{selected ? line(selected) : t('skillProfile.rolePicker.choose')}</span>
            <FiChevronDown className="h-4 w-4 shrink-0 text-sunbird-gray-75" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(28rem,90vw)] p-2">
          <label className="mb-2 flex items-center gap-2 rounded-lg border border-sunbird-gray-e5 px-3 py-2 text-sm">
            <FiSearch className="h-4 w-4 shrink-0 text-sunbird-gray-75" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('skillProfile.rolePicker.search')}
              aria-label={t('skillProfile.rolePicker.search')}
              className="w-full bg-transparent outline-none"
              data-testid="role-picker-search"
            />
          </label>
          <ul className="max-h-72 overflow-y-auto" role="listbox" aria-label={label}>
            {shown.map((code) => (
              <li key={code} role="option" aria-selected={code === selected}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(code);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`flex w-full flex-col rounded-md px-3 py-2 text-start text-sm hover:bg-sunbird-ivory ${
                    code === selected ? 'text-sunbird-brick' : 'text-foreground'
                  }`}
                  data-testid={`role-option-${code}`}
                >
                  <span className="font-medium">{roleName(code)}</span>
                  {detail?.(code) && <span className="text-xs text-sunbird-gray-75">{detail(code)}</span>}
                </button>
              </li>
            ))}
            {shown.length === 0 && <li className="px-3 py-2 text-sm text-sunbird-gray-75">{t('skillProfile.rolePicker.noMatch')}</li>}
          </ul>
        </PopoverContent>
      </Popover>
    </div>
  );
}
