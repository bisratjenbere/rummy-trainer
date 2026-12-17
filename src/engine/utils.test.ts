import { describe, it, expect } from 'vitest';
import { compareCardIds, combinations, sumPoints, computeMask, sumPointsInMask } from './utils';
import { parseCardShorthand } from './meld-validators';
import { createDecks, applyWildRank } from './cards';

describe('compareCardIds', () => {
  it('returns -1 when a.id < b.id', () => {
    const a = parseCardShorthand('5H');
    const b = parseCardShorthand('6H');

    // Assuming test ids are sequential
    expect(compareCardIds(a, b)).toBeLessThan(0);
  });

  it('returns 1 when a.id > b.id', () => {
    const a = parseCardShorthand('6H');
    const b = parseCardShorthand('5H');

    expect(compareCardIds(b, a)).toBeLessThan(0);
    expect(compareCardIds(a, b)).toBeGreaterThan(0);
  });

  it('returns 0 when a.id === b.id', () => {
    const card = parseCardShorthand('5H');
    expect(compareCardIds(card, card)).toBe(0);
  });

  it('sorts cards lexicographically', () => {
    const cards = [
      parseCardShorthand('KH'),
      parseCardShorthand('5H'),
      parseCardShorthand('AH'),
    ];

    const sorted = [...cards].sort(compareCardIds);

    // IDs should be in order
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      if (prev && curr) {
        expect(prev.id < curr.id).toBe(true);
      }
    }
  });
});

describe('combinations', () => {
  it('generates all 3-combinations from 5 items', () => {
    const items = [1, 2, 3, 4, 5];
    const result = combinations(items, 3);

    // C(5,3) = 10
    expect(result).toHaveLength(10);

    // Each combination should have 3 items
    for (const combo of result) {
      expect(combo).toHaveLength(3);
    }
  });

  it('generates all 2-combinations from 4 items', () => {
    const items = ['A', 'B', 'C', 'D'];
    const result = combinations(items, 2);

    // C(4,2) = 6
    expect(result).toHaveLength(6);

    expect(result).toContainEqual(['A', 'B']);
    expect(result).toContainEqual(['A', 'C']);
    expect(result).toContainEqual(['A', 'D']);
    expect(result).toContainEqual(['B', 'C']);
    expect(result).toContainEqual(['B', 'D']);
    expect(result).toContainEqual(['C', 'D']);
  });

  it('returns empty array for k > n', () => {
    const result = combinations([1, 2, 3], 5);
    expect(result).toEqual([]);
  });

  it('returns single empty combination for k = 0', () => {
    const result = combinations([1, 2, 3], 0);
    expect(result).toEqual([[]]);
  });

  it('handles empty array', () => {
    const result = combinations([], 2);
    expect(result).toEqual([]);
  });
});

describe('sumPoints', () => {
  it('calculates total points of cards', () => {
    const cards = [
      parseCardShorthand('KH'), // 10 points
      parseCardShorthand('5H'), // 5 points
      parseCardShorthand('AH'), // 10 points
    ];

    expect(sumPoints(cards, 7)).toBe(25);
  });

  it('returns 0 for empty array', () => {
    expect(sumPoints([], 7)).toBe(0);
  });

  it('handles jokers (0 points)', () => {
    const cards = [
      parseCardShorthand('JK'), // 0 points
      parseCardShorthand('5H'), // 5 points
    ];

    expect(sumPoints(cards, 7)).toBe(5);
  });
});

describe('computeMask', () => {
  it('computes bitmask for subset of cards', () => {
    const allCards = [
      parseCardShorthand('5H'), // index 0 -> bit 0
      parseCardShorthand('6H'), // index 1 -> bit 1
      parseCardShorthand('7H'), // index 2 -> bit 2
      parseCardShorthand('8H'), // index 3 -> bit 3
    ];

    const subset = [allCards[0]!, allCards[2]!]; // indices 0 and 2
    const mask = computeMask(subset, allCards);

    // Bits 0 and 2 should be set: 0b0101 = 5
    expect(mask).toBe(0b0101);
  });

  it('returns 0 for empty subset', () => {
    const allCards = [parseCardShorthand('5H'), parseCardShorthand('6H')];
    const mask = computeMask([], allCards);

    expect(mask).toBe(0);
  });

  it('computes full mask when subset equals allCards', () => {
    const allCards = [
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
      parseCardShorthand('7H'),
    ];

    const mask = computeMask(allCards, allCards);

    // All 3 bits set: 0b111 = 7
    expect(mask).toBe(0b111);
  });
});

describe('sumPointsInMask', () => {
  it('calculates total points for cards in bitmask', () => {
    const cards = [
      parseCardShorthand('KH'), // index 0, 10 points
      parseCardShorthand('5H'), // index 1, 5 points
      parseCardShorthand('AH'), // index 2, 10 points
      parseCardShorthand('2H'), // index 3, 2 points
    ];

    // Mask 0b1010 = indices 1 and 3
    const mask = 0b1010;
    const total = sumPointsInMask(cards, mask, 7);

    expect(total).toBe(7); // 5 + 2
  });

  it('returns 0 for mask = 0', () => {
    const cards = [parseCardShorthand('KH'), parseCardShorthand('5H')];
    expect(sumPointsInMask(cards, 0, 7)).toBe(0);
  });

  it('calculates correctly for full mask', () => {
    const cards = [
      parseCardShorthand('5H'), // 5 points
      parseCardShorthand('6H'), // 6 points
      parseCardShorthand('7H'), // 0 points (wild rank 7)
    ];

    const mask = 0b111; // all 3 cards
    const total = sumPointsInMask(cards, mask, 7);

    expect(total).toBe(11); // 5 + 6 + 0 (7 is wild)
  });

  it('derives wild status from wildRank argument, ignoring stale card flags', () => {
    // Build cards with wild rank 7, so 7H has isWildJoker: true, points: 0
    let deck = createDecks();
    deck = applyWildRank(deck, 7);
    const cards = [
      deck.find((c) => c.rank === 5 && c.suit === 'hearts' && c.deck === 1)!,
      deck.find((c) => c.rank === 7 && c.suit === 'hearts' && c.deck === 1)!,
      deck.find((c) => c.rank === 8 && c.suit === 'hearts' && c.deck === 1)!,
    ];

    // Verify setup: 7H should have isWildJoker: true, points: 0
    const sevenH = cards[1]!;
    expect(sevenH.isWildJoker).toBe(true);
    expect(sevenH.points).toBe(0);

    // Now call sumPoints with wildRank=8 - should treat 8H as wild, not 7H
    const totalWith8 = sumPoints(cards, 8);
    expect(totalWith8).toBe(12); // 5 + 7 + 0 (8 is wild with wildRank=8)

    // And with wildRank=5, should treat 5H as wild
    const totalWith5 = sumPoints(cards, 5);
    expect(totalWith5).toBe(15); // 0 + 7 + 8 (5 is wild with wildRank=5)
  });
});
