import { describe, it, expect } from 'vitest';
import { isNearSameSuit, isSameRankOtherSuit } from './proximity';
import { parseCardShorthand } from './meld-validators';

describe('isNearSameSuit', () => {
  it('returns true for nearby same-suit cards within maxDistance', () => {
    const card5H = parseCardShorthand('5H');
    const card7H = parseCardShorthand('7H');
    
    expect(isNearSameSuit(card5H, card7H, 2)).toBe(true);
  });

  it('returns false for same-suit cards beyond maxDistance', () => {
    const card5H = parseCardShorthand('5H');
    const card8H = parseCardShorthand('8H');
    
    expect(isNearSameSuit(card5H, card8H, 2)).toBe(false);
  });

  it('returns true for Ace-2 (Ace as 1)', () => {
    const cardAH = parseCardShorthand('AH');
    const card2H = parseCardShorthand('2H');
    
    expect(isNearSameSuit(cardAH, card2H, 1)).toBe(true);
  });

  it('returns true for K-A (Ace as 14)', () => {
    const cardKH = parseCardShorthand('KH');
    const cardAH = parseCardShorthand('AH');
    
    expect(isNearSameSuit(cardKH, cardAH, 1)).toBe(true);
  });

  it('returns true for identical rank (distance 0)', () => {
    const card5H = parseCardShorthand('5H');
    const card5H2 = parseCardShorthand('5H');
    
    expect(isNearSameSuit(card5H, card5H2, 0)).toBe(true);
  });

  it('returns false when either card is a joker', () => {
    const cardJK = parseCardShorthand('JK');
    const card5H = parseCardShorthand('5H');
    
    expect(isNearSameSuit(cardJK, card5H, 10)).toBe(false);
    expect(isNearSameSuit(card5H, cardJK, 10)).toBe(false);
  });

  it('returns false for different suits', () => {
    const card5H = parseCardShorthand('5H');
    const card5D = parseCardShorthand('5D');
    
    expect(isNearSameSuit(card5H, card5D, 0)).toBe(false);
  });

  it('handles Q-K correctly', () => {
    const cardQH = parseCardShorthand('QH');
    const cardKH = parseCardShorthand('KH');
    
    expect(isNearSameSuit(cardQH, cardKH, 1)).toBe(true);
  });

  it('handles 2-3 correctly', () => {
    const card2H = parseCardShorthand('2H');
    const card3H = parseCardShorthand('3H');
    
    expect(isNearSameSuit(card2H, card3H, 1)).toBe(true);
  });
});

describe('isSameRankOtherSuit', () => {
  it('returns true for same rank, different suits', () => {
    const card5H = parseCardShorthand('5H');
    const card5D = parseCardShorthand('5D');
    
    expect(isSameRankOtherSuit(card5H, card5D)).toBe(true);
  });

  it('returns false for same rank, same suit', () => {
    const card5H = parseCardShorthand('5H');
    const card5H2 = parseCardShorthand('5H');
    
    expect(isSameRankOtherSuit(card5H, card5H2)).toBe(false);
  });

  it('returns false when either card is a joker', () => {
    const cardJK = parseCardShorthand('JK');
    const card5H = parseCardShorthand('5H');
    
    expect(isSameRankOtherSuit(cardJK, card5H)).toBe(false);
    expect(isSameRankOtherSuit(card5H, cardJK)).toBe(false);
  });

  it('returns false for different ranks', () => {
    const card5H = parseCardShorthand('5H');
    const card6D = parseCardShorthand('6D');
    
    expect(isSameRankOtherSuit(card5H, card6D)).toBe(false);
  });
});
