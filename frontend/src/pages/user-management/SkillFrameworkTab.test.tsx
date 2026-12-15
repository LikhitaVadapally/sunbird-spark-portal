import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { SkillFrameworkTab } from './SkillFrameworkTab';
import * as hooks from '@/hooks/useCompetencyFrameworkAdmin';

vi.mock('@/hooks/useAppI18n', () => ({
  useAppI18n: () => ({ t: (k: string, p?: Record<string, unknown>) => (p ? `${k} ${JSON.stringify(p)}` : k) }),
}));
vi.mock('@/hooks/useCompetencyFrameworkAdmin', () => ({
  useCompetencyFrameworkOptions: vi.fn(),
  useReadCompetencyFramework: vi.fn(),
  useCreateCompetencyFramework: vi.fn(),
  useDownloadTermSheet: vi.fn(),
  useValidateTermSheet: vi.fn(),
  useCommitTermSheet: vi.fn(),
  usePublishCompetencyFramework: vi.fn(),
  useRetireCompetencyFramework: vi.fn(),
}));

// Radix Select needs real pointer events; a native <select> keeps the same contract for tests.
vi.mock('@/components/common/Select', () => ({
  Select: ({ value, onValueChange, children }: { value: string; onValueChange: (v: string) => void; children: ReactNode }) => (
    <select data-testid="skill-framework-id" value={value} onChange={(e) => onValueChange(e.target.value)}>
      <option value="" />
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: ReactNode }) => <>{children}</>,
  SelectItem: ({ value, disabled, children }: { value: string; disabled?: boolean; children: ReactNode }) => <option value={value} disabled={disabled}>{children}</option>,
}));

type Mut = { mutate: ReturnType<typeof vi.fn>; reset: ReturnType<typeof vi.fn>; isPending: boolean; isSuccess: boolean; data?: unknown; error?: unknown };
const mut = (over: Partial<Mut> = {}): Mut => ({ mutate: vi.fn(), reset: vi.fn(), isPending: false, isSuccess: false, data: undefined, error: null, ...over });
const asHook = (m: Mut) => m as unknown as ReturnType<typeof hooks.useValidateTermSheet>;

const summary = { toCreate: 12, toUpdate: 3, toUpdateLive: 1, toUpdateDraft: 2, toRetire: 2, errors: 0, warnings: 0 };
let read: Mut, create: Mut, download: Mut, validate: Mut, commit: Mut, publish: Mut, retire: Mut;

const setup = () => {
  vi.mocked(hooks.useCompetencyFrameworkOptions).mockReturnValue({ options: [{ id: 'fw_a', name: 'Nursing', status: 'Live' }], isLoading: false, isError: false });
  vi.mocked(hooks.useReadCompetencyFramework).mockReturnValue(asHook(read) as never);
  vi.mocked(hooks.useCreateCompetencyFramework).mockReturnValue(asHook(create) as never);
  vi.mocked(hooks.useDownloadTermSheet).mockReturnValue(asHook(download) as never);
  vi.mocked(hooks.useValidateTermSheet).mockReturnValue(asHook(validate));
  vi.mocked(hooks.useCommitTermSheet).mockReturnValue(asHook(commit) as never);
  vi.mocked(hooks.usePublishCompetencyFramework).mockReturnValue(asHook(publish) as never);
  vi.mocked(hooks.useRetireCompetencyFramework).mockReturnValue(asHook(retire) as never);
};

beforeEach(() => {
  vi.clearAllMocks();
  read = mut({ mutate: vi.fn((id: string, opts?: { onSuccess?: (fw: unknown) => void }) => opts?.onSuccess?.({ identifier: id, name: 'Nursing', status: 'Live', categories: [{ code: 'skill', terms: [{ code: 's1' }] }] })) });
  create = mut();
  download = mut();
  validate = mut();
  commit = mut();
  publish = mut();
  retire = mut();
  setup();
});

const renderTab = () => render(<SkillFrameworkTab channel="ch1" orgName="Org" />);
const openFramework = () => {
  fireEvent.change(screen.getByTestId('skill-framework-id'), { target: { value: 'fw_a' } });
};
const chooseFile = () => {
  const file = new File(['csv'], 'skills.csv', { type: 'text/csv' });
  fireEvent.change(screen.getByTestId('skill-framework-file'), { target: { files: [file] } });
  return file;
};

describe('SkillFrameworkTab', () => {
  it('opens an existing framework from the configured list', () => {
    renderTab();
    openFramework();
    expect(read.mutate).toHaveBeenCalledWith('fw_a', expect.anything());
    expect(screen.getByTestId('skill-framework-selected')).toHaveTextContent('Nursing (fw_a)');
  });

  it('creates a framework in the admin root-org channel, trimming input', () => {
    renderTab();
    fireEvent.click(screen.getByTestId('skill-framework-mode-new'));
    expect(screen.getByTestId('skill-framework-create')).toBeDisabled();
    fireEvent.change(screen.getByTestId('skill-framework-name'), { target: { value: ' Nursing ' } });
    fireEvent.change(screen.getByTestId('skill-framework-code'), { target: { value: ' nursing_skills ' } });
    fireEvent.click(screen.getByTestId('skill-framework-create'));
    expect(create.mutate).toHaveBeenCalledWith(
      {
        name: 'Nursing', code: 'nursing_skills', channel: 'ch1', description: '',
        levels: [
          { code: 'competencyarea', name: 'Competency Area' },
          { code: 'competency', name: 'Competency' },
          { code: 'skill', name: 'Skill' },
        ],
      },
      expect.anything()
    );
  });

  it('blocks Create while a level is not accepted', () => {
    renderTab();
    fireEvent.click(screen.getByTestId('skill-framework-mode-new'));
    fireEvent.change(screen.getByTestId('skill-framework-name'), { target: { value: 'Cooking' } });
    fireEvent.change(screen.getByTestId('skill-framework-code'), { target: { value: 'fw_cook' } });
    expect(screen.getByTestId('skill-framework-create')).toBeEnabled();
    fireEvent.change(screen.getByTestId('skill-framework-level-name-2'), { target: { value: 'Subject' } });
    expect(screen.getByTestId('skill-framework-create')).toBeDisabled();
    fireEvent.change(screen.getByTestId('skill-framework-level-name-2'), { target: { value: 'Cuisine' } });
    fireEvent.click(screen.getByTestId('skill-framework-create'));
    expect(create.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ levels: expect.arrayContaining([{ code: 'cuisine', name: 'Cuisine' }]) }),
      expect.anything()
    );
  });

  it('fills the framework code from the name until the code is edited', () => {
    renderTab();
    fireEvent.click(screen.getByTestId('skill-framework-mode-new'));
    fireEvent.change(screen.getByTestId('skill-framework-name'), { target: { value: 'Nursing Skills!' } });
    expect(screen.getByTestId('skill-framework-code')).toHaveValue('nursing_skills');
    fireEvent.change(screen.getByTestId('skill-framework-code'), { target: { value: 'nurse_fw' } });
    fireEvent.change(screen.getByTestId('skill-framework-name'), { target: { value: 'Nursing' } });
    expect(screen.getByTestId('skill-framework-code')).toHaveValue('nurse_fw');
  });

  // The code becomes the identifier and a URL segment.
  it('refuses a framework code with spaces or slashes', () => {
    renderTab();
    fireEvent.click(screen.getByTestId('skill-framework-mode-new'));
    fireEvent.change(screen.getByTestId('skill-framework-name'), { target: { value: 'N' } });
    fireEvent.change(screen.getByTestId('skill-framework-code'), { target: { value: 'a b/c' } });
    expect(screen.getByTestId('skill-framework-create')).toBeDisabled();
  });

  it('validates the chosen file against the open framework', () => {
    renderTab();
    openFramework();
    const file = chooseFile();
    fireEvent.click(screen.getByTestId('skill-framework-validate'));
    expect(validate.mutate).toHaveBeenCalledWith({ frameworkId: 'fw_a', file });
  });

  it('blocks uploads while the framework is in Review', () => {
    read.mutate = vi.fn((id: string, opts?: { onSuccess?: (fw: unknown) => void }) => opts?.onSuccess?.({ identifier: id, status: 'Review', categories: [{ code: 'skill', terms: [{ code: 's1' }] }] }));
    renderTab();
    openFramework();
    chooseFile();
    expect(screen.getByTestId('skill-framework-blocked')).toBeInTheDocument();
    expect(screen.getByTestId('skill-framework-validate')).toBeDisabled();
  });

  it('shows row errors and offers no commit when the sheet is invalid', () => {
    validate.data = {
      valid: false,
      summary: { ...summary, errors: 1 },
      rows: [{ index: 4, rowType: 'create', category: 'skill', code: 'x', status: 'FAILED', errCode: 'ERR_DANGLING_ASSOCIATION', errMsg: "Associated term 'skill:y' not found" }],
    };
    renderTab();
    openFramework();
    chooseFile();
    expect(screen.getByText("Associated term 'skill:y' not found")).toBeInTheDocument();
    expect(screen.queryByTestId('skill-framework-confirm')).not.toBeInTheDocument();
  });

  it('will not commit until the admin acknowledges the retire count', () => {
    validate.data = { valid: true, summary, rows: [] };
    renderTab();
    openFramework();
    const file = chooseFile();
    expect(screen.getByTestId('skill-framework-report-toRetire')).toHaveTextContent('2');
    const commitButton = screen.getByTestId('skill-framework-commit');
    expect(commitButton).toBeDisabled();
    expect(screen.getByText(/acknowledgeRetire.*"count":2/)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('skill-framework-acknowledge'));
    fireEvent.click(commitButton);
    expect(commit.mutate).toHaveBeenCalledWith({ frameworkId: 'fw_a', file });
  });

  it('offers publish only after a successful commit', () => {
    validate.data = { valid: true, summary, rows: [] };
    commit.data = { committed: true, summary: { created: 12, updated: 3, retired: 2 }, rows: [] };
    renderTab();
    openFramework();
    chooseFile();
    expect(screen.getByTestId('skill-framework-commit-report-retired')).toHaveTextContent('2');
    fireEvent.click(screen.getByTestId('skill-framework-publish'));
    expect(publish.mutate).toHaveBeenCalledWith('fw_a');
  });

  it('warns that a partially written commit was not rolled back', () => {
    commit.data = { committed: false, errCode: 'ERR_COMMIT_FAILED', summary: { errors: 1, warnings: 0 }, rows: [] };
    renderTab();
    openFramework();
    expect(screen.getByText('userManagement.skillFramework.commitPartial')).toBeInTheDocument();
    expect(screen.queryByTestId('skill-framework-publish')).not.toBeInTheDocument();
  });

  it('explains a blocked framework instead of echoing the raw server error', () => {
    validate.error = Object.assign(new Error('Cannot validate/commit terms'), { errCode: 'ERR_FRAMEWORK_REVIEW_IN_PROGRESS' });
    renderTab();
    openFramework();
    expect(screen.getByTestId('skill-framework-validate-error')).toHaveTextContent('userManagement.skillFramework.errors.editBlocked');
  });

  it('says so when there are no frameworks to pick', () => {
    vi.mocked(hooks.useCompetencyFrameworkOptions).mockReturnValue({ options: [], isLoading: false, isError: false });
    render(<SkillFrameworkTab channel="ch1" />);
    expect(screen.getByTestId('skill-framework-none')).toBeInTheDocument();
  });

  // Showing "No frameworks yet. Create one" here would push the admin to create a duplicate.
  it('shows loading, not "no frameworks", while the list loads', () => {
    vi.mocked(hooks.useCompetencyFrameworkOptions).mockReturnValue({ options: [], isLoading: true, isError: false });
    render(<SkillFrameworkTab channel="ch1" />);
    expect(screen.getByTestId('skill-framework-options-loading')).toBeInTheDocument();
    expect(screen.queryByTestId('skill-framework-none')).not.toBeInTheDocument();
  });

  it('shows an error, not "no frameworks", when the list fails', () => {
    vi.mocked(hooks.useCompetencyFrameworkOptions).mockReturnValue({ options: [], isLoading: false, isError: true });
    render(<SkillFrameworkTab channel="ch1" />);
    expect(screen.getByTestId('skill-framework-options-error')).toBeInTheDocument();
    expect(screen.queryByTestId('skill-framework-none')).not.toBeInTheDocument();
  });

  it('warns when an opened framework has no categories', () => {
    read.mutate = vi.fn((id: string, opts?: { onSuccess?: (fw: unknown) => void }) => opts?.onSuccess?.({ identifier: id, status: 'Draft' }));
    renderTab();
    openFramework();
    expect(screen.getByTestId('skill-framework-no-categories')).toBeInTheDocument();
  });

  it('saves the exported CSV in one click when it can be fetched', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, blob: () => Promise.resolve(new Blob(['csv'])) });
    vi.stubGlobal('fetch', fetchMock);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    download.isSuccess = true;
    download.data = 'https://blob/fw_a.csv';
    renderTab();
    openFramework();
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith('https://blob/fw_a.csv');
    expect(screen.queryByTestId('skill-framework-download-link')).not.toBeInTheDocument();
    click.mockRestore();
    vi.unstubAllGlobals();
  });

  it('falls back to a link when the export cannot be fetched', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('CORS')));
    download.isSuccess = true;
    download.data = 'https://blob/fw_a.csv';
    renderTab();
    openFramework();
    expect(await screen.findByTestId('skill-framework-download-link')).toHaveAttribute('href', 'https://blob/fw_a.csv');
    vi.unstubAllGlobals();
  });

  it('offers only the blank template for a new framework and names its categories', () => {
    read.mutate = vi.fn((id: string, opts?: { onSuccess?: (fw: unknown) => void }) =>
      opts?.onSuccess?.({ identifier: id, status: 'Draft', categories: [{ code: 'competencyarea' }, { code: 'skill' }] }));
    create.mutate = vi.fn((_input: unknown, opts?: { onSuccess?: (id: string) => void }) => opts?.onSuccess?.('fw_new'));
    renderTab();
    fireEvent.click(screen.getByTestId('skill-framework-mode-new'));
    fireEvent.change(screen.getByTestId('skill-framework-name'), { target: { value: 'New' } });
    fireEvent.change(screen.getByTestId('skill-framework-code'), { target: { value: 'fw_new' } });
    fireEvent.click(screen.getByTestId('skill-framework-create'));
    expect(screen.queryByTestId('skill-framework-download')).not.toBeInTheDocument();
    expect(screen.getByTestId('skill-framework-template')).toBeInTheDocument();
    expect(screen.getByTestId('skill-framework-new-hint')).toHaveTextContent('competencyarea, skill');
  });

  it('offers only the current skills export for a framework that has skills', () => {
    renderTab();
    openFramework();
    expect(screen.getByTestId('skill-framework-download')).toBeInTheDocument();
    expect(screen.queryByTestId('skill-framework-template')).not.toBeInTheDocument();
    expect(screen.queryByTestId('skill-framework-new-hint')).not.toBeInTheDocument();
  });

  it('treats an existing framework with no skills like a new one', () => {
    read.mutate = vi.fn((id: string, opts?: { onSuccess?: (fw: unknown) => void }) =>
      opts?.onSuccess?.({ identifier: id, status: 'Draft', categories: [{ code: 'competency', terms: [] }, { code: 'skill' }] }));
    renderTab();
    openFramework();
    expect(screen.queryByTestId('skill-framework-download')).not.toBeInTheDocument();
    expect(screen.getByTestId('skill-framework-template')).toBeInTheDocument();
    expect(screen.getByTestId('skill-framework-new-hint')).toHaveTextContent('competency, skill');
  });

  // Knowlg's read can omit a level's code; the hint must still name the framework's own levels.
  it('names a new framework\'s own levels, in order, when the read leaves out their codes', () => {
    read.mutate = vi.fn((id: string, opts?: { onSuccess?: (fw: unknown) => void }) =>
      opts?.onSuccess?.({ identifier: id, status: 'Draft', categories: [
        { identifier: `${id}_skill`, name: 'Skill', index: 4 },
        { identifier: `${id}_track`, name: 'Track', index: 1 },
        { identifier: `${id}_area`, name: 'Area', index: 2 },
        { identifier: `${id}_competency`, name: 'Competency', index: 3 },
      ] }));
    renderTab();
    openFramework();
    expect(screen.getByTestId('skill-framework-new-hint')).toHaveTextContent('track, area, competency, skill');
  });

  it('names the framework\'s own levels in the download hint of a framework that has skills', () => {
    read.mutate = vi.fn((id: string, opts?: { onSuccess?: (fw: unknown) => void }) =>
      opts?.onSuccess?.({ identifier: id, status: 'Live', categories: [
        { identifier: `${id}_track`, index: 1 },
        { identifier: `${id}_skill`, index: 2, terms: [{ code: 's1' }] },
      ] }));
    renderTab();
    openFramework();
    expect(screen.getByText(/userManagement\.skillFramework\.downloadHint/)).toHaveTextContent('track, skill');
  });

  it('commits straight away, without a warning, when nothing will be retired', () => {
    validate.data = { valid: true, summary: { ...summary, toRetire: 0 }, rows: [] };
    renderTab();
    openFramework();
    const file = chooseFile();
    expect(screen.queryByTestId('skill-framework-retire-warning')).not.toBeInTheDocument();
    expect(screen.queryByTestId('skill-framework-acknowledge')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('skill-framework-commit'));
    expect(commit.mutate).toHaveBeenCalledWith({ frameworkId: 'fw_a', file });
  });

  it('lists rows by level name and skill name, not codes', () => {
    read.mutate = vi.fn((id: string, opts?: { onSuccess?: (fw: unknown) => void }) =>
      opts?.onSuccess?.({ identifier: id, status: 'Live', categories: [{ code: 'skill', name: 'Clinical skill', terms: [{ code: 's1' }] }] }));
    validate.data = { valid: true, summary, rows: [{ index: 0, rowType: 'create', category: 'skill', code: 'hand_hygiene', name: 'Hand hygiene', status: 'SUCCESS' }] };
    renderTab();
    openFramework();
    chooseFile();
    const row = screen.getByTestId('skill-framework-report-row');
    expect(row).toHaveTextContent('Clinical skill');
    expect(row).toHaveTextContent('Hand hygiene');
    expect(row).not.toHaveTextContent('hand_hygiene');
  });

  it('lists the rows once: at the check, not again after the save', () => {
    const rows = [{ index: 0, rowType: 'create', category: 'skill', code: 's1', name: 'S1', status: 'SUCCESS' }];
    validate.data = { valid: true, summary, rows };
    commit.data = { committed: true, summary: { created: 1, updated: 0, retired: 0 }, rows };
    renderTab();
    openFramework();
    chooseFile();
    expect(screen.getAllByTestId('skill-framework-report-row')).toHaveLength(1);
    expect(screen.queryByTestId('skill-framework-commit-report-row')).not.toBeInTheDocument();
  });

  it('notes unchanged rows and offers no save when nothing changes', () => {
    validate.data = { valid: true, summary: { ...summary, toCreate: 0, toUpdate: 0, toRetire: 0, unchanged: 5 }, rows: [] };
    renderTab();
    openFramework();
    chooseFile();
    expect(screen.getByTestId('skill-framework-unchanged')).toHaveTextContent('"count":5');
    expect(screen.getByTestId('skill-framework-nothing')).toBeInTheDocument();
    expect(screen.queryByTestId('skill-framework-commit')).not.toBeInTheDocument();
  });

  it('collapses to a summary once published, and starts the next round from there', () => {
    read.mutate = vi.fn((id: string, opts?: { onSuccess?: (fw: unknown) => void }) =>
      opts?.onSuccess?.({ identifier: id, status: 'Draft', categories: [{ code: 'skill', terms: [] }] }));
    validate.data = { valid: true, summary, rows: [] };
    commit.data = { committed: true, summary: { created: 12, updated: 3, retired: 2 }, rows: [] };
    publish.isSuccess = true;
    renderTab();
    openFramework();
    chooseFile();
    expect(screen.getByTestId('skill-framework-published')).toHaveTextContent('"created":12');
    expect(screen.queryByTestId('skill-framework-publish')).not.toBeInTheDocument();
    expect(screen.queryByTestId('skill-framework-commit-result')).not.toBeInTheDocument();
    // Saved once, so the framework has skills now: the export is offered, not the blank template.
    expect(screen.getByTestId('skill-framework-download')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('skill-framework-more-changes'));
    expect(publish.reset).toHaveBeenCalled();
    expect(download.reset).toHaveBeenCalled();
  });

  describe('retire', () => {
    const openDraft = () => {
      read.mutate = vi.fn((id: string, opts?: { onSuccess?: (fw: unknown) => void }) => opts?.onSuccess?.({ identifier: id, name: 'Nursing', status: 'Draft', categories: [] }));
      setup();
      renderTab();
      openFramework();
    };

    it('is offered only for a Draft framework', () => {
      renderTab();
      openFramework();
      expect(screen.queryByTestId('skill-framework-retire')).not.toBeInTheDocument();
    });

    it('retires a Draft framework after confirming, then goes back to the picker', () => {
      retire.mutate = vi.fn((_id: string, opts?: { onSuccess?: () => void }) => opts?.onSuccess?.());
      openDraft();
      fireEvent.click(screen.getByTestId('skill-framework-retire'));
      expect(retire.mutate).not.toHaveBeenCalled();
      fireEvent.click(screen.getByTestId('skill-framework-retire-confirm'));
      expect(retire.mutate).toHaveBeenCalledWith('fw_a', expect.anything());
      expect(screen.queryByTestId('skill-framework-selected')).not.toBeInTheDocument();
    });

    it('does nothing when the confirmation is cancelled', () => {
      openDraft();
      fireEvent.click(screen.getByTestId('skill-framework-retire'));
      fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
      expect(retire.mutate).not.toHaveBeenCalled();
      expect(screen.getByTestId('skill-framework-selected')).toBeInTheDocument();
    });

    it('shows why a retire failed', () => {
      retire.error = Object.assign(new Error('nope'), { status: 403 });
      openDraft();
      expect(screen.getByTestId('skill-framework-retire-error')).toBeInTheDocument();
    });
  });

  describe('step train and help', () => {
    const state = (step: string) => screen.getByTestId(`skill-framework-train-${step}`).getAttribute('data-state');

    it('starts at the framework step and moves on as a framework opens and a file is chosen', () => {
      renderTab();
      expect(state('framework')).toBe('current');
      openFramework();
      expect(state('framework')).toBe('done');
      expect(state('download')).toBe('current');
      chooseFile();
      expect(state('download')).toBe('done');
      expect(state('check')).toBe('current');
    });

    it('flags the check step when the sheet has errors', () => {
      validate.data = { valid: false, summary: { ...summary, errors: 1 }, rows: [] };
      renderTab();
      openFramework();
      chooseFile();
      expect(state('check')).toBe('problem');
      expect(state('save')).toBe('upcoming');
    });

    it('goes back to the framework picker from the done framework step', () => {
      renderTab();
      openFramework();
      fireEvent.click(within(screen.getByTestId('skill-framework-train-framework')).getByRole('button'));
      expect(screen.getByTestId('skill-framework-picker')).toBeInTheDocument();
    });

    it("opens the help drawer with the open framework's levels", () => {
      renderTab();
      openFramework();
      fireEvent.click(screen.getByTestId('skill-framework-column-help'));
      expect(screen.getByTestId('skill-framework-help-levels')).toHaveTextContent('skill');
    });

    it('opens the help drawer before a framework is picked, with the default levels', () => {
      renderTab();
      fireEvent.click(screen.getByTestId('skill-framework-help-open'));
      expect(screen.getByTestId('skill-framework-help-levels')).toHaveTextContent('competencyarea');
    });
  });
});
