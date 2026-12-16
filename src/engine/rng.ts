import type { Rng } from './types';

/**
 * Creates a deterministic pseudo-random number generator using Mulberry32.
 * Returns an object with a next() method that produces values in [0, 1).
 * 
 * @param seed - Integer seed for the RNG (should be non-zero for best results)
 * @returns Rng object with next() method
 */
export function createRng(seed: number): Rng {
  // Mulberry32: fast, simple, deterministic PRNG
  // https://github.com/bryc/code/blob/master/jshash/PRNGs.md
  let state = seed >>> 0; // Ensure unsigned 32-bit integer
  
  return {
    next(): number {
      state = (state + 0x6D2B79F5) | 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      const result = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      return result;
    },
  };
}

/**
 * Shuffles an array using the Fisher-Yates algorithm with a seeded RNG.
 * Returns a new array; the input array is not mutated.
 * 
 * @param items - Array to shuffle
 * @param rng - Seeded random number generator
 * @returns New array with elements in shuffled order
 */
export function shuffle<T>(items: readonly T[], rng: Rng): readonly T[] {
  if (items.length === 0) {
    return [];
  }
  
  // Create a mutable copy
  const result = [...items];
  
  // Fisher-Yates shuffle
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    // Swap result[i] and result[j]
    const temp = result[i];
    const itemAtJ = result[j];
    if (temp !== undefined && itemAtJ !== undefined) {
      result[i] = itemAtJ;
      result[j] = temp;
    }
  }
  
  return result;
}
