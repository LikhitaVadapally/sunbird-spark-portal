import { FiChevronRight, FiSearch } from 'react-icons/fi';
import { useAppI18n } from '@/hooks/useAppI18n';
import type { FrameworkOption } from '@/services/skill/learnerFrameworks';

interface FrameworkListProps {
  frameworks: FrameworkOption[];
  query: string;
  onQuery: (q: string) => void;
  selected?: string;
  onSelect: (id: string) => void;
  /** The current role's framework, marked as such. */
  currentId?: string;
  /** Targets the learner already has, per framework. */
  targetCounts: Record<string, number>;
  isLoading: boolean;
  isError: boolean;
}

/** Step 1 of the target picker: the org's frameworks, searched on the server. */
export function FrameworkList({
  frameworks,
  query,
  onQuery,
  selected,
  onSelect,
  currentId,
  targetCounts,
  isLoading,
  isError,
}: Readonly<FrameworkListProps>) {
  const { t } = useAppI18n();
  const k = (key: string) => `skillProfile.targetPicker.${key}`;

  let body;
  if (isError) {
    body = (
      <p className="px-3 py-2 text-sm text-sunbird-brick" role="alert">
        {t(k('loadError'))}
      </p>
    );
  } else if (isLoading && frameworks.length === 0) {
    body = <p className="px-3 py-2 text-sm text-sunbird-gray-75">{t('loading')}</p>;
  } else if (frameworks.length === 0) {
    body = <p className="px-3 py-2 text-sm text-sunbird-gray-75">{t(k('noFrameworks'))}</p>;
  } else {
    body = (
      <ul className="flex flex-col" data-testid="target-picker-frameworks">
        {frameworks.map((f) => {
          const active = f.id === selected;
          const count = targetCounts[f.id] ?? 0;
          return (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => onSelect(f.id)}
                aria-current={active}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm ${
                  active ? 'bg-sunbird-brick/10 text-sunbird-brick' : 'text-foreground hover:bg-sunbird-ivory'
                }`}
                data-testid={`target-picker-framework-${f.id}`}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{f.name}</span>
                  {(f.id === currentId || count > 0) && (
                    <span className="truncate text-xs text-sunbird-gray-75">
                      {[f.id === currentId ? t(k('yourFramework')) : '', count > 0 ? t(k('targetCount'), { count }) : '']
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                </span>
                <FiChevronRight className="h-4 w-4 shrink-0 text-sunbird-gray-75 rtl:rotate-180" aria-hidden="true" />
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
          onChange={(e) => onQuery(e.target.value)}
          placeholder={t(k('searchFrameworks'))}
          aria-label={t(k('searchFrameworks'))}
          className="w-full bg-transparent outline-none"
          data-testid="target-picker-framework-search"
        />
      </label>
      <div className="min-h-0 flex-1 overflow-y-auto">{body}</div>
    </div>
  );
}
