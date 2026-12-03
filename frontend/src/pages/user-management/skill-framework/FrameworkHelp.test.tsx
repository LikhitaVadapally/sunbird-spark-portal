import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { FrameworkHelp, exampleRows } from './FrameworkHelp';

vi.mock('@/hooks/useAppI18n', () => ({
  useAppI18n: () => ({ t: (k: string, p?: Record<string, unknown>) => (p ? `${k} ${JSON.stringify(p)}` : k), isRTL: false }),
}));

const levels = [
  { code: 'area', name: 'Area' },
  { code: 'competency', name: 'Competency' },
  { code: 'skill', name: 'Skill' },
];

describe('exampleRows', () => {
  it('builds one row per level, each linked to the level above, in column order', () => {
    expect(exampleRows(levels)).toEqual([
      ['area', 'Area 1', 'area1', '', ''],
      ['competency', 'Competency 1', 'competency1', 'area:area1', ''],
      ['skill', 'Skill 1', 'skill1', 'competency:competency1', ''],
    ]);
  });
});

describe('FrameworkHelp', () => {
  it("explains the framework's own levels and columns", () => {
    render(<FrameworkHelp open onOpenChange={vi.fn()} levels={levels} />);
    const levelList = screen.getByTestId('skill-framework-help-levels');
    expect(within(levelList).getAllByRole('listitem')).toHaveLength(3);
    expect(levelList).toHaveTextContent('Skill');
    expect(screen.getByTestId('skill-framework-help-columns'))
      .toHaveTextContent('userManagement.skillFramework.help.columns.category {"codes":"area, competency, skill"}');
    expect(within(screen.getByTestId('skill-framework-help-example')).getAllByRole('row')).toHaveLength(4);
  });

  it('renders nothing while closed', () => {
    render(<FrameworkHelp open={false} onOpenChange={vi.fn()} levels={levels} />);
    expect(screen.queryByTestId('skill-framework-help')).toBeNull();
  });
});
