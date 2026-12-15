import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { RolePicker } from './RolePicker';

vi.mock('@/hooks/useAppI18n', () => ({ useAppI18n: () => ({ t: (k: string) => k }) }));

const names: Record<string, string> = { a: 'Nurse', b: 'Officer', c: 'Lead', d: 'Dispenser', e: 'Analyst' };
const frameworks: Record<string, string> = { a: 'Nursing', b: 'Nursing', c: 'Nursing', d: 'Pharmacy', e: 'Data' };
const renderIt = (roles: string[], onSelect = vi.fn()) =>
  render(
    <RolePicker
      roles={roles}
      selected={roles[0]}
      roleName={(c) => names[c] ?? c}
      detail={(c) => frameworks[c] ?? ''}
      onSelect={onSelect}
      label="Show next steps for"
    />
  );

describe('RolePicker', () => {
  it('shows tabs for a handful of roles', () => {
    renderIt(['a', 'b']);
    expect(screen.getAllByRole('tab')).toHaveLength(2);
    expect(screen.queryByTestId('role-picker-dropdown')).not.toBeInTheDocument();
  });

  it('switches to a searchable dropdown, with each role\'s framework, past four roles', () => {
    const onSelect = vi.fn();
    renderIt(['a', 'b', 'c', 'd', 'e'], onSelect);
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(screen.getByTestId('role-picker-dropdown')).toHaveTextContent('Nurse · Nursing');
    fireEvent.click(screen.getByTestId('role-picker-dropdown'));
    fireEvent.change(screen.getByTestId('role-picker-search'), { target: { value: 'pharm' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    fireEvent.click(screen.getByTestId('role-option-d'));
    expect(onSelect).toHaveBeenCalledWith('d');
  });

  it('says so when the search matches nothing, and renders nothing with no roles', () => {
    renderIt(['a', 'b', 'c', 'd', 'e']);
    fireEvent.click(screen.getByTestId('role-picker-dropdown'));
    fireEvent.change(screen.getByTestId('role-picker-search'), { target: { value: 'zzz' } });
    expect(screen.getByText('skillProfile.rolePicker.noMatch')).toBeInTheDocument();
  });

  it('renders nothing with no roles', () => {
    expect(renderIt([]).container).toBeEmptyDOMElement();
  });

  it('names the framework on pills only where role names clash', () => {
    const names: Record<string, string> = { 'a:dev': 'Developer', 'b:dev': 'Developer', 'a:lead': 'Lead' };
    render(
      <RolePicker
        roles={['a:dev', 'b:dev', 'a:lead']}
        roleName={(c) => names[c]!}
        detail={(c) => (c.startsWith('a') ? 'Alpha' : 'Beta')}
        onSelect={vi.fn()}
        label="Show next steps for"
      />
    );
    expect(screen.getByTestId('role-option-a:dev')).toHaveTextContent('Developer · Alpha');
    expect(screen.getByTestId('role-option-b:dev')).toHaveTextContent('Developer · Beta');
    expect(screen.getByTestId('role-option-a:lead')).toHaveTextContent(/^Lead$/);
  });
});
