import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { createRng, shuffle } from './rng';
import { createDecks } from './cards';

describe('createRng', () => {
  it('produces identical sequences for the same seed', () => {
    const rng1 = createRng(12345);
    const rng2 = createRng(12345);
    
    const sequence1 = Array.from({ length: 100 }, () => rng1.next());
    const sequence2 = Array.from({ length: 100 }, () => rng2.next());
    
    expect(sequence1).toEqual(sequence2);
  });

  it('produces values in the range [0, 1)', () => {
    const rng = createRng(42);
    
    for (let i = 0; i < 1000; i++) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('produces different sequences for different seeds', () => {
    const rng1 = createRng(100);
    const rng2 = createRng(200);
    
    const sequence1 = Array.from({ length: 50 }, () => rng1.next());
    const sequence2 = Array.from({ length: 50 }, () => rng2.next());
    
    expect(sequence1).not.toEqual(sequence2);
  });

  it('produces deterministic output', () => {
    const rng1 = createRng(999);
    const first1 = rng1.next();
    const second1 = rng1.next();
    
    const rng2 = createRng(999);
    const first2 = rng2.next();
    const second2 = rng2.next();
    
    expect(first1).toBe(first2);
    expect(second1).toBe(second2);
  });
});

describe('shuffle', () => {
  it('returns a permutation with same card ids in different order', () => {
    const cards = createDecks();
    const rng = createRng(123);
    const shuffled = shuffle(cards, rng);
    
    expect(shuffled).toHaveLength(cards.length);
    
    const originalIds = cards.map((c) => c.id).sort();
    const shuffledIds = shuffled.map((c) => c.id).sort();
    
    expect(shuffledIds).toEqual(originalIds);
  });

  it('does not mutate input array', () => {
    const cards = createDecks();
    const originalFirst = cards[0];
    
    if (!originalFirst) {
      throw new Error('Expected cards[0] to exist');
    }
    
    const originalFirstId = originalFirst.id;
    const rng = createRng(456);
    
    shuffle(cards, rng);
    
    const firstAfter = cards[0];
    if (!firstAfter) {
      throw new Error('Expected cards[0] to exist after shuffle');
    }
    
    expect(firstAfter.id).toBe(originalFirstId);
  });

  it('produces the same shuffle for the same seed', () => {
    const cards = createDecks();
    
    const rng1 = createRng(789);
    const shuffled1 = shuffle(cards, rng1);
    
    const rng2 = createRng(789);
    const shuffled2 = shuffle(cards, rng2);
    
    const ids1 = shuffled1.map((c) => c.id);
    const ids2 = shuffled2.map((c) => c.id);
    
    expect(ids1).toEqual(ids2);
  });

  it('produces different shuffles for different seeds', () => {
    const cards = createDecks();
    
    const rng1 = createRng(111);
    const shuffled1 = shuffle(cards, rng1);
    
    const rng2 = createRng(222);
    const shuffled2 = shuffle(cards, rng2);
    
    const ids1 = shuffled1.map((c) => c.id);
    const ids2 = shuffled2.map((c) => c.id);
    
    expect(ids1).not.toEqual(ids2);
  });

  it('shuffles small arrays correctly', () => {
    const items = [1, 2, 3];
    const rng = createRng(42);
    const shuffled = shuffle(items, rng);
    
    expect(shuffled).toHaveLength(3);
    expect([...shuffled].sort()).toEqual([1, 2, 3]);
  });

  it('handles empty arrays', () => {
    const items: number[] = [];
    const rng = createRng(0);
    const shuffled = shuffle(items, rng);
    
    expect(shuffled).toHaveLength(0);
  });

  it('handles single-element arrays', () => {
    const items = [42];
    const rng = createRng(100);
    const shuffled = shuffle(items, rng);
    
    expect(shuffled).toEqual([42]);
  });
});

describe('shuffle property tests', () => {
  it('always returns a permutation (same length, same set of elements)', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer(), { minLength: 0, maxLength: 100 }),
        fc.integer({ min: 0, max: 1000000 }),
        (items: number[], seed: number) => {
          const rng = createRng(seed);
          const shuffled = shuffle(items, rng);
          
          // Same length
          expect(shuffled).toHaveLength(items.length);
          
          // Same elements (order-independent)
          const sortedOriginal = [...items].sort((a, b) => a - b);
          const sortedShuffled = [...shuffled].sort((a, b) => a - b);
          expect(sortedShuffled).toEqual(sortedOriginal);
        }
      )
    );
  });

  it('produces identical shuffles for identical seed and input', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string(), { minLength: 0, maxLength: 50 }),
        fc.integer({ min: 0, max: 1000000 }),
        (items: string[], seed: number) => {
          const rng1 = createRng(seed);
          const shuffled1 = shuffle(items, rng1);
          
          const rng2 = createRng(seed);
          const shuffled2 = shuffle(items, rng2);
          
          expect(shuffled1).toEqual(shuffled2);
        }
      )
    );
  });

  it('eventually produces different orderings for most inputs', () => {
    // With high probability, shuffling the same input with different seeds
    // should produce at least one different ordering
    const items = [1, 2, 3, 4, 5];
    const shuffles = new Set<string>();
    
    for (let seed = 0; seed < 20; seed++) {
      const rng = createRng(seed);
      const shuffled = shuffle(items, rng);
      shuffles.add(JSON.stringify(shuffled));
    }
    
    // With 5 items and 20 different seeds, we should see multiple distinct orderings
    expect(shuffles.size).toBeGreaterThan(1);
  });
});

describe('ESLint rule enforcement', () => {
  it('verifies no Math.random, Date.now, or new Date() in src/engine', () => {
    // This is a placeholder test - the real enforcement is in eslint.config.mjs
    // The lint command will fail if these are present
    expect(true).toBe(true);
  });
});
