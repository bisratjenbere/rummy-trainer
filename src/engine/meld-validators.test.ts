import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { isPureSequence, isImpureSequence, isSet, parseCardShorthand } from './meld-validators';
import { createDecks } from './cards';
import meldsFixtures from './__fixtures__/melds.json';

describe('parseCardShorthand', () => {
  it('parses rank and suit correctly', () => {
    const card5H = parseCardShorthand('5H');
    expect(card5H.rank).toBe(5);
    expect(card5H.suit).toBe('hearts');
    
    const cardKD = parseCardShorthand('KD');
    expect(cardKD.rank).toBe(13);
    expect(cardKD.suit).toBe('diamonds');
    
    const cardAS = parseCardShorthand('AS');
    expect(cardAS.rank).toBe(1);
    expect(cardAS.suit).toBe('spades');
  });

  it('parses printed joker', () => {
    const joker = parseCardShorthand('JK');
    expect(joker.rank).toBe(0);
    expect(joker.suit).toBe('joker');
    expect(joker.isPrintedJoker).toBe(true);
  });

  it('parses 10 correctly', () => {
    const card10C = parseCardShorthand('10C');
    expect(card10C.rank).toBe(10);
    expect(card10C.suit).toBe('clubs');
  });

  it('assigns unique ids to each parsed card', () => {
    const card1 = parseCardShorthand('5H');
    const card2 = parseCardShorthand('5H');
    expect(card1.id).not.toBe(card2.id);
  });
});

describe('isPureSequence', () => {
  it('validates all pure sequence fixtures', () => {
    const pureFixtures = meldsFixtures.filter((f) => f.isPure);
    
    for (const fixture of pureFixtures) {
      const cards = fixture.cards.map(parseCardShorthand);
      const result = isPureSequence(cards, fixture.wildRank);
      expect(result).toBe(true);
    }
  });

  it('rejects all non-pure fixtures', () => {
    const nonPureFixtures = meldsFixtures.filter((f) => !f.isPure);
    
    for (const fixture of nonPureFixtures) {
      const cards = fixture.cards.map(parseCardShorthand);
      const result = isPureSequence(cards, fixture.wildRank);
      expect(result).toBe(false);
    }
  });

  it('accepts wild-rank cards in natural position', () => {
    // Fixture 2: 6H 7H 8H with wildRank 7
    const cards = ['6H', '7H', '8H'].map(parseCardShorthand);
    expect(isPureSequence(cards, 7)).toBe(true);
  });

  it('rejects groups with printed jokers', () => {
    const cards = ['5H', 'JK', '7H'].map(parseCardShorthand);
    expect(isPureSequence(cards, 8)).toBe(false);
  });

  it('rejects mixed suits', () => {
    const cards = ['5H', '6S', '7H'].map(parseCardShorthand);
    expect(isPureSequence(cards, 8)).toBe(false);
  });

  it('rejects wrap-around sequences', () => {
    const cards = ['KS', 'AS', '2S'].map(parseCardShorthand);
    expect(isPureSequence(cards, 8)).toBe(false);
  });

  it('rejects size 2', () => {
    const cards = ['5H', '6H'].map(parseCardShorthand);
    expect(isPureSequence(cards, 8)).toBe(false);
  });

  it('rejects size 5', () => {
    const cards = ['5H', '6H', '7H', '8H', '9H'].map(parseCardShorthand);
    expect(isPureSequence(cards, 8)).toBe(false);
  });
});

describe('isImpureSequence', () => {
  it('validates all impure sequence fixtures', () => {
    const impureFixtures = meldsFixtures.filter((f) => f.isImpure && f.expected === 'IMPURE_SEQUENCE');
    
    for (const fixture of impureFixtures) {
      const cards = fixture.cards.map(parseCardShorthand);
      const result = isImpureSequence(cards, fixture.wildRank);
      expect(result).toBe(true);
    }
  });

  it('accepts joker as substitute', () => {
    // Fixture 10: 5H JK 7H (joker = 6)
    const cards = ['5H', 'JK', '7H'].map(parseCardShorthand);
    expect(isImpureSequence(cards, 8)).toBe(true);
  });

  it('accepts wild-rank card as substitute', () => {
    // Fixture 12: 6H 7D 8H (wild 7, 7D substitutes)
    const cards = ['6H', '7D', '8H'].map(parseCardShorthand);
    expect(isImpureSequence(cards, 7)).toBe(true);
  });

  it('accepts two jokers with one natural', () => {
    // Fixture 16: JK JK 5H
    const cards = ['JK', 'JK', '5H'].map(parseCardShorthand);
    expect(isImpureSequence(cards, 8)).toBe(true);
  });

  it('rejects all-joker groups', () => {
    // Fixture 17: JK JK JK
    const cards = ['JK', 'JK', 'JK'].map(parseCardShorthand);
    expect(isImpureSequence(cards, 8)).toBe(false);
  });

  it('rejects groups that need wrap-around', () => {
    // Fixture 15: KH JK 2H
    const cards = ['KH', 'JK', '2H'].map(parseCardShorthand);
    expect(isImpureSequence(cards, 8)).toBe(false);
  });

  it('handles 9H JK JK correctly', () => {
    // Fixture 18: should return true for isImpureSequence
    const cards = ['9H', 'JK', 'JK'].map(parseCardShorthand);
    expect(isImpureSequence(cards, 8)).toBe(true);
  });
});

describe('isSet', () => {
  it('validates all set fixtures', () => {
    const setFixtures = meldsFixtures.filter((f) => f.isSet && f.expected === 'SET');
    
    for (const fixture of setFixtures) {
      const cards = fixture.cards.map(parseCardShorthand);
      const result = isSet(cards, fixture.wildRank);
      expect(result).toBe(true);
    }
  });

  it('accepts same rank different suits', () => {
    // Fixture 19: 9H 9S 9D
    const cards = ['9H', '9S', '9D'].map(parseCardShorthand);
    expect(isSet(cards, 8)).toBe(true);
  });

  it('accepts 4-card sets', () => {
    // Fixture 20: 9H 9S 9D 9C
    const cards = ['9H', '9S', '9D', '9C'].map(parseCardShorthand);
    expect(isSet(cards, 8)).toBe(true);
  });

  it('accepts joker filling a suit', () => {
    // Fixture 21: 9H 9S JK
    const cards = ['9H', '9S', 'JK'].map(parseCardShorthand);
    expect(isSet(cards, 8)).toBe(true);
  });

  it('accepts wild-rank cards as natural', () => {
    // Fixture 24: 7H 7S 7D (wild 7)
    const cards = ['7H', '7S', '7D'].map(parseCardShorthand);
    expect(isSet(cards, 7)).toBe(true);
  });

  it('accepts wild-rank card as substitute', () => {
    // Fixture 25: 9H 9S 7D (wild 7)
    const cards = ['9H', '9S', '7D'].map(parseCardShorthand);
    expect(isSet(cards, 7)).toBe(true);
  });

  it('rejects duplicate suits', () => {
    // Fixture 22: 9H 9H 9S
    const cards = ['9H', '9H', '9S'].map(parseCardShorthand);
    expect(isSet(cards, 8)).toBe(false);
  });

  it('rejects different ranks', () => {
    // Fixture 23: 9H 9S 10D
    const cards = ['9H', '9S', '10D'].map(parseCardShorthand);
    expect(isSet(cards, 8)).toBe(false);
  });

  it('handles 9H JK JK correctly', () => {
    // Fixture 18: should return true for isSet too
    const cards = ['9H', 'JK', 'JK'].map(parseCardShorthand);
    expect(isSet(cards, 8)).toBe(true);
  });
});

describe('wild-rank examples', () => {
  it('validates 7H 7S 7D as set when wild is 7', () => {
    const cards = ['7H', '7S', '7D'].map(parseCardShorthand);
    expect(isSet(cards, 7)).toBe(true);
    expect(isPureSequence(cards, 7)).toBe(false);
  });

  it('validates 7H JK JK as both set and impure when wild is 7', () => {
    const cards = ['7H', 'JK', 'JK'].map(parseCardShorthand);
    expect(isSet(cards, 7)).toBe(true);
    expect(isImpureSequence(cards, 7)).toBe(true);
    expect(isPureSequence(cards, 7)).toBe(false);
  });

  it('validates 9H 9S 7D as set when wild is 7', () => {
    const cards = ['9H', '9S', '7D'].map(parseCardShorthand);
    expect(isSet(cards, 7)).toBe(true);
    expect(isPureSequence(cards, 7)).toBe(false);
    expect(isImpureSequence(cards, 7)).toBe(false);
  });
});

describe('property tests', () => {
  it('reordering cards does not change validation result', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...meldsFixtures),
        fc.array(fc.integer({ min: 0, max: 100 })),
        (fixture, _randomSeed) => {
          const cards = fixture.cards.map(parseCardShorthand);
          
          // Test all permutations for small groups
          if (cards.length <= 4) {
            const permutations = generatePermutations(cards);
            
            const pureResults = permutations.map((perm) => 
              isPureSequence(perm, fixture.wildRank)
            );
            const impureResults = permutations.map((perm) => 
              isImpureSequence(perm, fixture.wildRank)
            );
            const setResults = permutations.map((perm) => 
              isSet(perm, fixture.wildRank)
            );
            
            // All results should be the same
            expect(new Set(pureResults).size).toBe(1);
            expect(new Set(impureResults).size).toBe(1);
            expect(new Set(setResults).size).toBe(1);
          }
        }
      ),
      { numRuns: 50 }
    );
  });
});

describe('edge cases', () => {
  it('handles empty array', () => {
    expect(isPureSequence([], 8)).toBe(false);
    expect(isImpureSequence([], 8)).toBe(false);
    expect(isSet([], 8)).toBe(false);
  });

  it('handles single card', () => {
    const cards = ['5H'].map(parseCardShorthand);
    expect(isPureSequence(cards, 8)).toBe(false);
    expect(isImpureSequence(cards, 8)).toBe(false);
    expect(isSet(cards, 8)).toBe(false);
  });

  it('handles duplicate card ids', () => {
    // Use actual duplicate cards from the deck
    const decks = createDecks();
    const fiveHearts = decks.filter((c) => c.rank === 5 && c.suit === 'hearts');
    const sixHearts = decks.filter((c) => c.rank === 6 && c.suit === 'hearts');
    
    if (fiveHearts[0] && fiveHearts[1] && sixHearts[0]) {
      const duplicates = [fiveHearts[0], fiveHearts[1], sixHearts[0]];
      
      // Should be invalid due to duplicate cards
      expect(isPureSequence(duplicates, 8)).toBe(false);
      expect(isImpureSequence(duplicates, 8)).toBe(false);
      expect(isSet(duplicates, 8)).toBe(false);
    }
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
