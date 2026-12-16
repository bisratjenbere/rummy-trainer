import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { classifyMeld } from './classify';
import { parseCardShorthand } from './meld-validators';
import meldsFixtures from './__fixtures__/melds.json';

describe('classifyMeld', () => {
  it('classifies all fixtures correctly', () => {
    for (const fixture of meldsFixtures) {
      const cards = fixture.cards.map(parseCardShorthand);
      const result = classifyMeld(cards, fixture.wildRank);
      
      expect(result.kind).toBe(fixture.expected);
    }
  });

  it('classifies pure sequences', () => {
    const pureFixtures = meldsFixtures.filter((f) => f.expected === 'PURE_SEQUENCE');
    
    for (const fixture of pureFixtures) {
      const cards = fixture.cards.map(parseCardShorthand);
      const result = classifyMeld(cards, fixture.wildRank);
      
      expect(result.kind).toBe('PURE_SEQUENCE');
      expect(result.naturalCount).toBe(cards.length);
      expect(result.jokerCount).toBe(0);
    }
  });

  it('classifies impure sequences', () => {
    const impureFixtures = meldsFixtures.filter((f) => f.expected === 'IMPURE_SEQUENCE');
    
    for (const fixture of impureFixtures) {
      const cards = fixture.cards.map(parseCardShorthand);
      const result = classifyMeld(cards, fixture.wildRank);
      
      expect(result.kind).toBe('IMPURE_SEQUENCE');
      expect(result.jokerCount).toBeGreaterThan(0);
      expect(result.naturalCount + result.jokerCount).toBe(cards.length);
    }
  });

  it('classifies sets', () => {
    const setFixtures = meldsFixtures.filter((f) => f.expected === 'SET');
    
    for (const fixture of setFixtures) {
      const cards = fixture.cards.map(parseCardShorthand);
      const result = classifyMeld(cards, fixture.wildRank);
      
      expect(result.kind).toBe('SET');
      expect(result.naturalCount + result.jokerCount).toBe(cards.length);
    }
  });

  it('classifies invalid melds', () => {
    const invalidFixtures = meldsFixtures.filter((f) => f.expected === 'INVALID');
    
    for (const fixture of invalidFixtures) {
      const cards = fixture.cards.map(parseCardShorthand);
      const result = classifyMeld(cards, fixture.wildRank);
      
      expect(result.kind).toBe('INVALID');
    }
  });

  it('enforces precedence: PURE_SEQUENCE > IMPURE_SEQUENCE > SET > INVALID', () => {
    // Fixture 18: 9H JK JK (wild 8) is both impure sequence and set
    // Should be classified as IMPURE_SEQUENCE due to precedence
    const cards = ['9H', 'JK', 'JK'].map(parseCardShorthand);
    const result = classifyMeld(cards, 8);
    
    expect(result.kind).toBe('IMPURE_SEQUENCE');
  });

  it('counts natural cards correctly for pure sequences', () => {
    // Fixture 1: 5H 6H 7H (wild 8)
    const cards = ['5H', '6H', '7H'].map(parseCardShorthand);
    const result = classifyMeld(cards, 8);
    
    expect(result.kind).toBe('PURE_SEQUENCE');
    expect(result.naturalCount).toBe(3);
    expect(result.jokerCount).toBe(0);
  });

  it('counts natural cards correctly when wild-rank plays naturally', () => {
    // Fixture 2: 6H 7H 8H (wild 7)
    const cards = ['6H', '7H', '8H'].map(parseCardShorthand);
    const result = classifyMeld(cards, 7);
    
    expect(result.kind).toBe('PURE_SEQUENCE');
    expect(result.naturalCount).toBe(3);
    expect(result.jokerCount).toBe(0);
  });

  it('counts jokers correctly for impure sequences', () => {
    // Fixture 10: 5H JK 7H (wild 8)
    const cards = ['5H', 'JK', '7H'].map(parseCardShorthand);
    const result = classifyMeld(cards, 8);
    
    expect(result.kind).toBe('IMPURE_SEQUENCE');
    expect(result.naturalCount).toBe(2);
    expect(result.jokerCount).toBe(1);
  });

  it('counts jokers correctly with two printed jokers', () => {
    // Fixture 16: JK JK 5H (wild 8)
    const cards = ['JK', 'JK', '5H'].map(parseCardShorthand);
    const result = classifyMeld(cards, 8);
    
    expect(result.kind).toBe('IMPURE_SEQUENCE');
    expect(result.naturalCount).toBe(1);
    expect(result.jokerCount).toBe(2);
  });

  it('counts wild-rank cards as jokers when they substitute', () => {
    // Fixture 12: 6H 7D 8H (wild 7, 7D substitutes)
    const cards = ['6H', '7D', '8H'].map(parseCardShorthand);
    const result = classifyMeld(cards, 7);
    
    expect(result.kind).toBe('IMPURE_SEQUENCE');
    expect(result.naturalCount).toBe(2);
    expect(result.jokerCount).toBe(1);
  });

  it('counts wild-rank cards as natural in sets', () => {
    // Fixture 24: 7H 7S 7D (wild 7, all natural)
    const cards = ['7H', '7S', '7D'].map(parseCardShorthand);
    const result = classifyMeld(cards, 7);
    
    expect(result.kind).toBe('SET');
    expect(result.naturalCount).toBe(3);
    expect(result.jokerCount).toBe(0);
  });

  it('counts wild-rank card as joker in sets when substituting', () => {
    // Fixture 25: 9H 9S 7D (wild 7, 7D substitutes)
    const cards = ['9H', '9S', '7D'].map(parseCardShorthand);
    const result = classifyMeld(cards, 7);
    
    expect(result.kind).toBe('SET');
    expect(result.naturalCount).toBe(2);
    expect(result.jokerCount).toBe(1);
  });

  it('handles printed jokers correctly', () => {
    // Fixture 21: 9H 9S JK (wild 8)
    const cards = ['9H', '9S', 'JK'].map(parseCardShorthand);
    const result = classifyMeld(cards, 8);
    
    expect(result.kind).toBe('SET');
    expect(result.naturalCount).toBe(2);
    expect(result.jokerCount).toBe(1);
  });

  it('classifies all-joker groups as invalid', () => {
    // Fixture 17: JK JK JK (wild 8)
    const cards = ['JK', 'JK', 'JK'].map(parseCardShorthand);
    const result = classifyMeld(cards, 8);
    
    expect(result.kind).toBe('INVALID');
    expect(result.naturalCount).toBe(0);
    expect(result.jokerCount).toBe(3);
  });

  it('handles empty arrays', () => {
    const result = classifyMeld([], 8);
    expect(result.kind).toBe('INVALID');
    expect(result.naturalCount).toBe(0);
    expect(result.jokerCount).toBe(0);
  });

  it('handles single card', () => {
    const cards = ['5H'].map(parseCardShorthand);
    const result = classifyMeld(cards, 8);
    
    expect(result.kind).toBe('INVALID');
  });
});

describe('classifyMeld property tests', () => {
  it('reordering does not change classification', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...meldsFixtures),
        (fixture) => {
          const cards = fixture.cards.map(parseCardShorthand);
          
          if (cards.length <= 4) {
            const permutations = generatePermutations(cards);
            
            const classifications = permutations.map((perm) => 
              classifyMeld(perm, fixture.wildRank).kind
            );
            
            // All classifications should be the same
            expect(new Set(classifications).size).toBe(1);
            expect(classifications[0]).toBe(fixture.expected);
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  it('natural and joker counts are consistent across reorderings', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...meldsFixtures.filter((f) => f.cards.length <= 4)),
        (fixture) => {
          const cards = fixture.cards.map(parseCardShorthand);
          const permutations = generatePermutations(cards);
          
          const results = permutations.map((perm) => 
            classifyMeld(perm, fixture.wildRank)
          );
          
          // All should have same natural/joker counts
          const naturalCounts = new Set(results.map((r) => r.naturalCount));
          const jokerCounts = new Set(results.map((r) => r.jokerCount));
          
          expect(naturalCounts.size).toBe(1);
          expect(jokerCounts.size).toBe(1);
        }
      ),
      { numRuns: 50 }
    );
  });
});

// Helper function to generate all permutations
function generatePermutations<T>(arr: readonly T[]): T[][] {
  if (arr.length <= 1) return [arr.slice()];
  
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i++) {
    const current = arr[i];
    if (!current) continue;
    
    const remaining = arr.slice(0, i).concat(arr.slice(i + 1));
    const perms = generatePermutations(remaining);
    
    for (const perm of perms) {
      result.push([current, ...perm]);
    }
  }
  
  return result;
}
