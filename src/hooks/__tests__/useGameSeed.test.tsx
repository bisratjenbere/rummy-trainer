/**
 * useGameSeed.test.tsx
 * Tests for useGameSeed hook validation
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useGameSeed } from '../useGameSeed';

// Mock useSearchParams
const mockSearchParams = new Map<string, string>();

vi.mock('next/navigation', () => ({
  useSearchParams: () => ({
    get: (key: string) => mockSearchParams.get(key) ?? null,
  }),
}));

describe('useGameSeed', () => {
  beforeEach(() => {
    mockSearchParams.clear();
  });

  it('should return null when no seed param exists', () => {
    const { result } = renderHook(() => useGameSeed());
    expect(result.current).toEqual({ seed: null, wild: null, error: null });
  });

  it('should parse valid seed without wild parameter', () => {
    mockSearchParams.set('seed', '12345');
    const { result } = renderHook(() => useGameSeed());

    expect(result.current.seed).toBe(12345);
    // Hook only validates explicit wild param, doesn't calculate it from seed
    expect(result.current.wild).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it('should return error for non-integer seed', () => {
    mockSearchParams.set('seed', 'abc');
    const { result } = renderHook(() => useGameSeed());

    expect(result.current.seed).toBeNull();
    expect(result.current.wild).toBeNull();
    expect(result.current.error).toBe('Invalid seed: must be an integer');
  });

  it('should return error for decimal seed', () => {
    mockSearchParams.set('seed', '123.45');
    const { result } = renderHook(() => useGameSeed());

    expect(result.current.seed).toBeNull();
    expect(result.current.wild).toBeNull();
    expect(result.current.error).toBe('Invalid seed: must be an integer');
  });

  it('should handle explicit wild parameter', () => {
    mockSearchParams.set('seed', '1000');
    mockSearchParams.set('wild', '7');
    const { result } = renderHook(() => useGameSeed());

    expect(result.current.seed).toBe(1000);
    expect(result.current.wild).toBe(7);
    expect(result.current.error).toBeNull();
  });

  it('should validate wild parameter range', () => {
    mockSearchParams.set('seed', '1000');
    mockSearchParams.set('wild', '14');
    const { result } = renderHook(() => useGameSeed());

    expect(result.current.error).toBe('Invalid wild: must be 1-13');
  });
});
