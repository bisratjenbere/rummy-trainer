import { describe, it, expect } from 'vitest';
import { sequenceOuts, countOuts, liveOuts } from './outs';
import { parseCardShorthand } from './meld-validators';
import { createDecks } from './cards';

describe('sequenceOuts', () => {
  it('returns 2 outs for open-ended pair 5H 6H', () => {
    const card5H = parseCardShorthand('5H');
    const card6H = parseCardShorthand('6H');
    
    const outs = sequenceOuts(card5H, card6H);
    
    expect(outs).toHaveLength(2);
    
    // Should have 4H and 7H (deck 1 copies)
    const ranks = outs.map((c) => c.rank).sort();
    expect(ranks).toEqual([4, 7]);
    
    // All should be deck 1
    for (const out of outs) {
      expect(out.deck).toBe(1);
      expect(out.suit).toBe('hearts');
    }
  });

  it('returns 1 out for edge pair AH 2H (Ace low)', () => {
    const cardAH = parseCardShorthand('AH');
    const card2H = parseCardShorthand('2H');
    
    const outs = sequenceOuts(cardAH, card2H);
    
    expect(outs).toHaveLength(1);
    expect(outs[0]?.rank).toBe(3);
    expect(outs[0]?.suit).toBe('hearts');
  });

  it('returns 1 out for edge pair KH AH (Ace high)', () => {
    const cardKH = parseCardShorthand('KH');
    const cardAH = parseCardShorthand('AH');
    
    const outs = sequenceOuts(cardKH, cardAH);
    
    expect(outs).toHaveLength(1);
    expect(outs[0]?.rank).toBe(12); // Queen
    expect(outs[0]?.suit).toBe('hearts');
  });

  it('returns 2 outs for 2H 3H (can complete with A or 4)', () => {
    const card2H = parseCardShorthand('2H');
    const card3H = parseCardShorthand('3H');
    
    const outs = sequenceOuts(card2H, card3H);
    
    expect(outs).toHaveLength(2);
    
    const ranks = outs.map((c) => c.rank).sort();
    expect(ranks).toEqual([1, 4]); // Ace and 4
  });

  it('returns 2 outs for QH KH (can complete with J or A)', () => {
    const cardQH = parseCardShorthand('QH');
    const cardKH = parseCardShorthand('KH');
    
    const outs = sequenceOuts(cardQH, cardKH);
    
    expect(outs).toHaveLength(2);
    
    const ranks = outs.map((c) => c.rank).sort();
    expect(ranks).toEqual([1, 11]); // Ace and Jack
  });

  it('returns empty for non-consecutive cards', () => {
    const card5H = parseCardShorthand('5H');
    const card8H = parseCardShorthand('8H');
    
    const outs = sequenceOuts(card5H, card8H);
    
    expect(outs).toHaveLength(0);
  });

  it('returns empty for different suits', () => {
    const card5H = parseCardShorthand('5H');
    const card6D = parseCardShorthand('6D');
    
    const outs = sequenceOuts(card5H, card6D);
    
    expect(outs).toHaveLength(0);
  });
});

describe('countOuts', () => {
  it('detects open-ended pairs', () => {
    const hand = [
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
      parseCardShorthand('9D'),
    ];
    
    const result = countOuts(hand, 8);
    
    expect(result.openEndedPairs.length).toBeGreaterThan(0);
    
    const pair = result.openEndedPairs[0];
    if (pair) {
      const outs = sequenceOuts(pair[0], pair[1]);
      expect(outs).toHaveLength(2);
    }
  });

  it('ignores printed jokers', () => {
    const hand = [
      parseCardShorthand('JK'),
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
    ];
    
    const result = countOuts(hand, 8);
    
    // Should still find the 5H-6H pair
    expect(result.openEndedPairs.length).toBeGreaterThan(0);
  });

  it('ignores wild-rank cards', () => {
    const hand = [
      parseCardShorthand('8H'), // wild if wildRank = 8
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
    ];
    
    const result = countOuts(hand, 8);
    
    // 8H should be filtered out
    // Should still find the 5H-6H pair
    expect(result.openEndedPairs.length).toBeGreaterThan(0);
  });

  it('detects triangles', () => {
    const hand = [
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
      parseCardShorthand('5D'), // Different suit, same rank as 5H
    ];
    
    const result = countOuts(hand, 8);
    
    expect(result.triangles.length).toBeGreaterThan(0);
    
    const triangle = result.triangles[0];
    if (triangle) {
      expect(triangle.type).toBe('triangle');
      expect(triangle.pair).toHaveLength(2);
      expect(triangle.third).toBeDefined();
      expect(triangle.outs).toHaveLength(2); // sequence outs only
    }
  });

  it('triangle pair also appears in openEndedPairs', () => {
    const hand = [
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
      parseCardShorthand('5D'),
    ];
    
    const result = countOuts(hand, 8);
    
    // The 5H-6H pair should be in both openEndedPairs and triangles
    expect(result.openEndedPairs.length).toBeGreaterThan(0);
    expect(result.triangles.length).toBeGreaterThan(0);
  });

  it('matches cards by suit and rank', () => {
    const hand = [
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
    ];
    
    const result = countOuts(hand, 10);
    
    const pair = result.openEndedPairs[0];
    if (pair) {
      const outs = sequenceOuts(pair[0], pair[1]);
      // Outs should be 4H and 7H
      expect(outs.every((o) => o.suit === 'hearts')).toBe(true);
    }
  });
});

describe('liveOuts', () => {
  it('returns correct counts with no visible cards', () => {
    const outs = [
      parseCardShorthand('4H'),
      parseCardShorthand('7H'),
    ];
    
    const result = liveOuts(outs, []);
    
    expect(result.cards).toBe(2); // 2 distinct cards
    expect(result.copies).toBe(4); // 2 copies each
  });

  it('reduces count when cards are visible', () => {
    const outs = [
      parseCardShorthand('4H'),
      parseCardShorthand('7H'),
    ];
    
    const visible = [
      parseCardShorthand('4H'), // One copy of 4H visible
    ];
    
    const result = liveOuts(outs, visible);
    
    expect(result.cards).toBe(2); // Both cards still have unseen copies
    expect(result.copies).toBe(3); // 1 copy of 4H + 2 copies of 7H
  });

  it('excludes fully visible cards', () => {
    const decks = createDecks();
    const fourHearts = decks.filter((c) => c.rank === 4 && c.suit === 'hearts');
    
    const outs = [
      parseCardShorthand('4H'),
      parseCardShorthand('7H'),
    ];
    
    const visible = fourHearts; // Both copies of 4H visible
    
    const result = liveOuts(outs, visible);
    
    expect(result.cards).toBe(1); // Only 7H has unseen copies
    expect(result.copies).toBe(2); // 2 copies of 7H
  });

  it('matches by suit and rank, not by card id', () => {
    const outs = [
      parseCardShorthand('4H'),
    ];
    
    // Different card object with same suit+rank
    const visible = [
      parseCardShorthand('4H'),
    ];
    
    const result = liveOuts(outs, visible);
    
    // Should recognize the visible card as matching
    expect(result.copies).toBe(1); // 1 copy remaining
  });
});
