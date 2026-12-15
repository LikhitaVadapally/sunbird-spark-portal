import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { StepTrain, type TrainStep } from './StepTrain';

vi.mock('@/hooks/useAppI18n', () => ({
  useAppI18n: () => ({ t: (k: string, p?: Record<string, unknown>) => (p ? `${k} ${JSON.stringify(p)}` : k) }),
}));

const steps = (onSelect = vi.fn()): TrainStep[] => [
  { key: 'a', label: 'First', state: 'done', onSelect },
  { key: 'b', label: 'Second', state: 'current' },
  { key: 'c', label: 'Third', state: 'upcoming', onSelect: vi.fn() },
];

describe('StepTrain', () => {
  it('shows each step with its state and marks the current one', () => {
    render(<StepTrain steps={steps()} testId="t" />);
    expect(screen.getByTestId('t-a')).toHaveAttribute('data-state', 'done');
    expect(screen.getByTestId('t-b')).toHaveAttribute('aria-current', 'step');
    expect(screen.getByTestId('t-c')).toHaveAttribute('data-state', 'upcoming');
  });

  it('lets a done step be clicked, but not an upcoming one', () => {
    const onSelect = vi.fn();
    render(<StepTrain steps={steps(onSelect)} testId="t" />);
    fireEvent.click(within(screen.getByTestId('t-a')).getByRole('button'));
    expect(onSelect).toHaveBeenCalled();
    expect(within(screen.getByTestId('t-c')).queryByRole('button')).toBeNull();
  });

  it('shows "step n of m" and the active label for small screens', () => {
    render(<StepTrain steps={steps()} testId="t" />);
    const compact = screen.getByTestId('t-compact');
    expect(compact).toHaveTextContent('{"n":2,"total":3}');
    expect(compact).toHaveTextContent('Second');
    expect(within(compact).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  });

  it('treats a problem step as the active one', () => {
    render(<StepTrain steps={[{ key: 'a', label: 'First', state: 'done' }, { key: 'b', label: 'Broken', state: 'problem' }]} testId="t" />);
    expect(screen.getByTestId('t-b')).toHaveAttribute('aria-current', 'step');
    expect(screen.getByTestId('t-compact')).toHaveTextContent('Broken');
  });
});
