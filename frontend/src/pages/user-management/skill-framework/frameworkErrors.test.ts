import { describe, it, expect } from 'vitest';
import { describeFrameworkError } from './frameworkErrors';

const t = (k: string, p?: Record<string, unknown>) => (p ? `${k} ${JSON.stringify(p)}` : k);

describe('describeFrameworkError', () => {
  it('explains a code taken by another framework, including a retired one, instead of the raw graph error', () => {
    const raw = { errCode: 'CONSTRAINT_VALIDATION_FAILED', message: 'Error! Node with this identifier or unique property already exists.' };
    expect(describeFrameworkError(raw, t)).toBe('userManagement.skillFramework.errors.duplicateFramework');
    expect(describeFrameworkError({ errCode: 'ERR_DUPLICATE_CODE' }, t)).toBe('userManagement.skillFramework.errors.duplicateFramework');
  });

  it('shows the server message for codes without their own copy', () => {
    expect(describeFrameworkError({ errCode: 'ERR_X', message: 'Bad file' }, t))
      .toBe('userManagement.skillFramework.errors.withDetail {"detail":"Bad file"}');
  });
});
