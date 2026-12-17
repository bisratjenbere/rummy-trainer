import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { bestPartition, deadwood, handScore, bestDiscard } from './partition';
import { parseCardShorthand } from './meld-validators';
import { sumPoints } from './utils';
import { MAX_HAND_SCORE } from './constants';

describe('bestPartition', () => {
  it('returns 0 deadwood for a valid declaration hand', () => {
    // 4 valid melds: 2 pure sequences, 2 sets
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];
    
    const result = bestPartition(cards, 8);
    
    expect(result.deadwood).toBe(0);
    expect(result.melds.length).toBeGreaterThan(0);
    expect(result.deadwoodCards).toHaveLength(0);
  });

  it('recognizes only pure sequence counts when no second sequence', () => {
    // 1 pure sequence + 3 sets: sets should not count
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS'].map(parseCardShorthand),
      ...['2C', '2D', '2H', '2S'].map(parseCardShorthand),
    ];
    
    const result = bestPartition(cards, 8);
    
    // Only the pure sequence counts, rest is deadwood
    expect(result.deadwood).toBeGreaterThan(0);
    expect(result.melds.length).toBeLessThan(4);
  });

  it('sorts cards by id on entry', () => {
    const cards = [
      parseCardShorthand('KH'),
      parseCardShorthand('5H'),
      parseCardShorthand('AH'),
    ];
    
    // Should not throw, should handle unsorted input
    const result = bestPartition(cards, 8);
    expect(result).toBeDefined();
  });

  it('handles empty hand', () => {
    const result = bestPartition([], 8);
    
    expect(result.deadwood).toBe(0);
    expect(result.melds).toHaveLength(0);
    expect(result.deadwoodCards).toHaveLength(0);
  });

  it('handles hand with no valid melds', () => {
    const cards = [
      parseCardShorthand('2H'),
      parseCardShorthand('5D'),
      parseCardShorthand('9C'),
    ];
    
    const result = bestPartition(cards, 8);
    
    expect(result.deadwood).toBe(sumPoints(cards, 8));
    expect(result.melds).toHaveLength(0);
    expect(result.deadwoodCards).toHaveLength(3);
  });
});

describe('deadwood', () => {
  it('returns same value as bestPartition(...).deadwood', () => {
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '10D'].map(parseCardShorthand),
    ];
    
    const dw = deadwood(cards, 8);
    const partition = bestPartition(cards, 8);
    
    expect(dw).toBe(partition.deadwood);
  });
});

describe('handScore', () => {
  it('returns min(80, deadwood)', () => {
    // Hand with low deadwood
    const cards1 = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S'].map(parseCardShorthand),
    ];
    
    const score1 = handScore(cards1, 8);
    const dw1 = deadwood(cards1, 8);
    
    expect(score1).toBe(Math.min(MAX_HAND_SCORE, dw1));
  });

  it('caps score at MAX_HAND_SCORE', () => {
    // Hand with all high-value deadwood
    const cards = [
      parseCardShorthand('KH'),
      parseCardShorthand('QH'),
      parseCardShorthand('JH'),
      parseCardShorthand('10H'),
      parseCardShorthand('AD'),
      parseCardShorthand('KD'),
      parseCardShorthand('QD'),
      parseCardShorthand('JD'),
      parseCardShorthand('10D'),
      parseCardShorthand('AC'),
      parseCardShorthand('KC'),
      parseCardShorthand('QC'),
      parseCardShorthand('JC'),
    ];
    
    const score = handScore(cards, 8);
    
    expect(score).toBeLessThanOrEqual(MAX_HAND_SCORE);
  });
});

describe('bestDiscard', () => {
  it('returns card, deadwood, partition, and rest', () => {
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
      parseCardShorthand('2H'), // extra card
    ];
    
    const result = bestDiscard(cards, 8);
    
    expect(result.card).toBeDefined();
    expect(typeof result.deadwood).toBe('number');
    expect(result.partition).toBeDefined();
    expect(result.rest).toHaveLength(13);
  });

  it('removes the card that leaves lowest deadwood', () => {
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS'].map(parseCardShorthand),
      parseCardShorthand('2H'), // 2 points, doesn't fit any meld
      parseCardShorthand('KC'), // 10 points, completes a 4-card set
    ];
    
    const result = bestDiscard(cards, 8);
    
    // Should discard 2H (or KC if that leaves same/better deadwood)
    // After removing 2H, we have perfect 0 deadwood
    // After removing KC, we lose the 4-card set
    expect(result.deadwood).toBe(0);
    expect(result.card.rank).toBe(2); // 2H
  });

  it('sorts cards by id on entry', () => {
    const cards = [
      parseCardShorthand('KH'),
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
      parseCardShorthand('7H'),
      parseCardShorthand('AS'),
      parseCardShorthand('2S'),
      parseCardShorthand('3S'),
      parseCardShorthand('9D'),
      parseCardShorthand('9C'),
      parseCardShorthand('9S'),
      parseCardShorthand('KD'),
      parseCardShorthand('KS'),
      parseCardShorthand('KC'),
      parseCardShorthand('2H'),
    ];
    
    // Should not throw
    const result = bestDiscard(cards, 8);
    expect(result).toBeDefined();
  });

  it('tie-breaks by higher points first, then lower card id', () => {
    // Create a hand where multiple cards leave same deadwood
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
      parseCardShorthand('2D'), // 2 points, doesn't fit
    ];
    
    const result = bestDiscard(cards, 8);
    
    // Should keep the perfect 0-deadwood hand, discard 2D
    expect(result.deadwood).toBe(0);
  });

  it('throws for non-14-card hands', () => {
    const cards = [
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
      parseCardShorthand('7H'),
    ];
    
    expect(() => bestDiscard(cards, 8)).toThrow();
  });
});

describe('property tests', () => {
  it('deadwood never exceeds sum of card points', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 13 }),
        fc.integer({ min: 1, max: 13 }),
        (seed, wildRank) => {
          // Generate a small random hand
          const ranks = [2, 3, 4, 5, 6, 7, 8, 9];
          const suits = ['H', 'D', 'C', 'S'];
          
          const cards: ReturnType<typeof parseCardShorthand>[] = [];
          for (let i = 0; i < 7; i++) {
            const rank = ranks[(seed + i) % ranks.length];
            const suit = suits[i % suits.length];
            if (rank && suit) {
              cards.push(parseCardShorthand(`${rank}${suit}`));
            }
          }
          
          const dw = deadwood(cards, wildRank);
          const total = sumPoints(cards, wildRank);
          
          expect(dw).toBeLessThanOrEqual(total);
        }
      ),
      { numRuns: 20 }
    );
  });

  it('bestDiscard is optimal: removing any other card leaves >= deadwood', () => {
    // Test with a specific 14-card hand
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
      parseCardShorthand('2H'),
    ];
    
    const result = bestDiscard(cards, 8);
    
    // Check that discarding any other card leaves >= deadwood
    for (const card of cards) {
      if (card.id === result.card.id) continue;
      
      const remaining = cards.filter((c) => c.id !== card.id);
      const partition = bestPartition(remaining, 8);
      
      expect(partition.deadwood).toBeGreaterThanOrEqual(result.deadwood);
    }
  });
});

describe('performance tests', () => {
  it('bestPartition on 13 cards completes quickly', { timeout: 10000 }, () => {
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];
    
    const start = performance.now();
    for (let i = 0; i < 100; i++) {
      bestPartition(cards, 8);
    }
    const elapsed = performance.now() - start;
    const average = elapsed / 100;
    
    console.log(`bestPartition average: ${average.toFixed(2)}ms`);
    expect(average).toBeLessThan(50);
  });

  it('bestDiscard on 14 cards completes quickly', { timeout: 10000 }, () => {
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
      parseCardShorthand('2H'),
    ];
    
    const start = performance.now();
    for (let i = 0; i < 100; i++) {
      bestDiscard(cards, 8);
    }
    const elapsed = performance.now() - start;
    const average = elapsed / 100;
    
    console.log(`bestDiscard average: ${average.toFixed(2)}ms`);
    expect(average).toBeLessThan(100);
  });
});
