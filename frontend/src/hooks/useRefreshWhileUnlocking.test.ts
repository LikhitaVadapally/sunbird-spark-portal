import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import {
  useRefreshWhileUnlocking,
  UNLOCK_REFRESH_INTERVAL_MS,
  UNLOCK_REFRESH_LIMIT,
} from './useRefreshWhileUnlocking';

const mockInvalidate = vi.fn().mockResolvedValue(undefined);
vi.mock('./useViewerSummary', () => ({
  useInvalidateViewerSummary: () => mockInvalidate,
}));

describe('useRefreshWhileUnlocking', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockInvalidate.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it('does nothing when not waiting', () => {
    renderHook(() => useRefreshWhileUnlocking(false));
    vi.advanceTimersByTime(UNLOCK_REFRESH_INTERVAL_MS * 3);
    expect(mockInvalidate).not.toHaveBeenCalled();
  });

  it('refreshes until the next course opens', () => {
    const { rerender } = renderHook(({ waiting }) => useRefreshWhileUnlocking(waiting), {
      initialProps: { waiting: true },
    });
    vi.advanceTimersByTime(UNLOCK_REFRESH_INTERVAL_MS * 2);
    expect(mockInvalidate).toHaveBeenCalledTimes(2);

    rerender({ waiting: false });
    vi.advanceTimersByTime(UNLOCK_REFRESH_INTERVAL_MS * 3);
    expect(mockInvalidate).toHaveBeenCalledTimes(2);
  });

  it('gives up after the limit', () => {
    renderHook(() => useRefreshWhileUnlocking(true));
    vi.advanceTimersByTime(UNLOCK_REFRESH_INTERVAL_MS * UNLOCK_REFRESH_LIMIT * 3);
    expect(mockInvalidate).toHaveBeenCalledTimes(UNLOCK_REFRESH_LIMIT);
  });
});
