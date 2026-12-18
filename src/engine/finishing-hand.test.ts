import { describe, it, expect } from 'vitest';
import { finishingHand } from './finishing-hand';
import type { Card } from './types';

describe('finishingHand', () => {
  const makeCard = (id: string, rank: number): Card => ({
    id,
    deck: 1,
    suit: 'hearts',
    rank,
    points: rank,
    isPrintedJoker: false,
    isWildJoker: false,
  });

  const hand13 = [
    makeCard('5H', 5),
    makeCard('6H', 6),
    makeCard('7H', 7),
    makeCard('8H', 8),
    makeCard('9H', 9),
    makeCard('10H', 10),
    makeCard('JH', 11),
    makeCard('QH', 12),
    makeCard('KH', 13),
    makeCard('AS', 1),
    makeCard('2S', 2),
    makeCard('3S', 3),
    makeCard('4S', 4),
  ];

  const drawnCard = makeCard('5S', 5);

  it('discarding drawnCard returns hand13 unchanged', () => {
    const result = finishingHand(hand13, drawnCard, drawnCard.id);
    expect(result).toEqual(hand13);
    expect(result).toHaveLength(13);
  });

  it('discarding from hand replaces that card with drawnCard', () => {
    const result = finishingHand(hand13, drawnCard, '7H');
    
    expect(result).toHaveLength(13);
    expect(result.some(c => c.id === '7H')).toBe(false);
    expect(result.some(c => c.id === drawnCard.id)).toBe(true);
    
    // Other cards unchanged
    expect(result.some(c => c.id === '5H')).toBe(true);
    expect(result.some(c => c.id === '6H')).toBe(true);
  });

  it('throws if hand has wrong length', () => {
    const shortHand = hand13.slice(0, 12);
    expect(() => finishingHand(shortHand, drawnCard, drawnCard.id)).toThrow(
      'finishingHand requires exactly 13 cards'
    );
  });

  it('throws if cardId not found in hand or drawnCard', () => {
    expect(() => finishingHand(hand13, drawnCard, 'INVALID_ID')).toThrow(
      'cardId INVALID_ID not found'
    );
  });

  it('replacing first card works', () => {
    const result = finishingHand(hand13, drawnCard, hand13[0]!.id);
    expect(result[0]!.id).toBe(drawnCard.id);
  });

  it('replacing last card works', () => {
    const result = finishingHand(hand13, drawnCard, hand13[12]!.id);
    expect(result[12]!.id).toBe(drawnCard.id);
  });

  it('result is always 13 cards', () => {
    const testCases = [
      drawnCard.id,
      hand13[0]!.id,
      hand13[6]!.id,
      hand13[12]!.id,
    ];

    for (const cardId of testCases) {
      const result = finishingHand(hand13, drawnCard, cardId);
      expect(result).toHaveLength(13);
    }
  });
});
