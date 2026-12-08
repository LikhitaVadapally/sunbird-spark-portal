import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { SKILL_CATCH_UP_INTERVAL_MS, SKILL_CATCH_UP_MAX_MS, useSkillCatchUp } from './useSkillCatchUp';

describe('useSkillCatchUp', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('re-reads the profile on an interval while skills are awaited', () => {
    const refetch = vi.fn();
    const { result } = renderHook(() => useSkillCatchUp(['cuisine-italian'], refetch));
    expect(result.current).toBe(true);
    act(() => vi.advanceTimersByTime(SKILL_CATCH_UP_INTERVAL_MS * 3));
    expect(refetch).toHaveBeenCalledTimes(3);
  });

  it('stops and reports done once the skills arrive', () => {
    const refetch = vi.fn();
    const { result, rerender } = renderHook(({ codes }) => useSkillCatchUp(codes, refetch), {
      initialProps: { codes: ['cuisine-italian'] as string[] },
    });
    act(() => vi.advanceTimersByTime(SKILL_CATCH_UP_INTERVAL_MS));
    rerender({ codes: [] });
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(SKILL_CATCH_UP_INTERVAL_MS * 3));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('gives up after the time limit so a skill that never arrives does not poll forever (negative)', () => {
    const refetch = vi.fn();
    const { result } = renderHook(() => useSkillCatchUp(['cuisine-italian'], refetch));
    act(() => vi.advanceTimersByTime(SKILL_CATCH_UP_MAX_MS + SKILL_CATCH_UP_INTERVAL_MS));
    expect(result.current).toBe(false);
    const calls = refetch.mock.calls.length;
    act(() => vi.advanceTimersByTime(SKILL_CATCH_UP_INTERVAL_MS * 3));
    expect(refetch).toHaveBeenCalledTimes(calls);
  });

  it('does nothing when no skills are awaited (negative)', () => {
    const refetch = vi.fn();
    const { result } = renderHook(() => useSkillCatchUp([], refetch));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(SKILL_CATCH_UP_INTERVAL_MS * 3));
    expect(refetch).not.toHaveBeenCalled();
  });
});
