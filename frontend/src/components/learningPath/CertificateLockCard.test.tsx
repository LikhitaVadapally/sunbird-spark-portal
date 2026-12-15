import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CertificateLockCard } from './CertificateLockCard';

vi.mock('@/hooks/useAppI18n', () => ({
  useAppI18n: () => ({ t: (key: string) => key }),
}));

describe('CertificateLockCard', () => {
  it('renders nothing while it is not yet known whether the batch has a certificate', () => {
    const { container } = render(<CertificateLockCard levelCount={2} doneLevels={2} unlocked />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing when the batch has no certificate template, even when complete (negative)', () => {
    const { container } = render(<CertificateLockCard levelCount={2} doneLevels={2} unlocked hasCertificate={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows a locked certificate when the batch has a template and the path is not done', () => {
    render(<CertificateLockCard levelCount={2} doneLevels={1} unlocked={false} hasCertificate />);
    expect(screen.getByTestId('certificate-lock-card')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'learningPath.locked' })).toBeDisabled();
  });

  it('enables download when the batch has a template and the path is done', () => {
    render(<CertificateLockCard levelCount={2} doneLevels={2} unlocked hasCertificate />);
    expect(screen.getByRole('button', { name: 'learningPath.download' })).toBeEnabled();
  });
});
