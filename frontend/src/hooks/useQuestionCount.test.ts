import React from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useQuestionCount } from './useQuestionCount';

const { mockGetHierarchy } = vi.hoisted(() => ({ mockGetHierarchy: vi.fn() }));
vi.mock('@/services/QuestionSetService', () => ({ questionSetService: { getHierarchy: mockGetHierarchy } }));
vi.mock('./useAuthInfo', () => ({ useUserId: () => 'u1' }));

const question = (identifier: string) => ({ identifier, objectType: 'Question', mimeType: 'application/vnd.sunbird.question' });
const section = (identifier: string, ...questions: string[]) => ({
  identifier,
  objectType: 'QuestionSet',
  mimeType: 'application/vnd.sunbird.questionset',
  children: questions.map(question),
});

const render = (ids: string[]) => {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } });
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client }, children);
  return renderHook(() => useQuestionCount(ids), { wrapper });
};

describe('useQuestionCount', () => {
  beforeEach(() => vi.clearAllMocks());

  it('counts the questions in every section, not the sections', async () => {
    mockGetHierarchy.mockResolvedValue({
      questionset: { ...section('qs'), children: [section('s1', 'q1', 'q2'), section('s2', 'q3')] },
    });
    const { result } = render(['qs']);
    expect(result.current).toBeUndefined();
    await waitFor(() => expect(result.current).toBe(3));
  });

  it('stays unknown when a question set cannot be read', async () => {
    mockGetHierarchy.mockRejectedValue(new Error('404'));
    const { result } = render(['qs']);
    await waitFor(() => expect(mockGetHierarchy).toHaveBeenCalledTimes(2));
    expect(result.current).toBeUndefined();
  });
});
