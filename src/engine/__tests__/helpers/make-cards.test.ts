import { describe, it, expect } from 'vitest';
import { makeCards } from './make-cards';

describe('makeCards', () => {
  it('parses basic card shorthand', () => {
    const cards = makeCards(['5H', '6H', '7H'], 8);
    expect(cards).toHaveLength(3);
    expect(cards[0]!.rank).toBe(5);
    expect(cards[0]!.suit).toBe('hearts');
    expect(cards[1]!.rank).toBe(6);
    expect(cards[2]!.rank).toBe(7);
  });

  it('applies wildRank flags correctly', () => {
    const cards = makeCards(['8H', '9H'], 8);
    expect(cards[0]!.isWildJoker).toBe(true);
    expect(cards[0]!.rank).toBe(8);
    expect(cards[1]!.isWildJoker).toBe(false);
    expect(cards[1]!.rank).toBe(9);
  });

  it('parses face cards', () => {
    const cards = makeCards(['AS', 'JD', 'QC', 'KH'], 8);
    expect(cards[0]!.rank).toBe(1);
    expect(cards[1]!.rank).toBe(11);
    expect(cards[2]!.rank).toBe(12);
    expect(cards[3]!.rank).toBe(13);
  });

  it('parses joker', () => {
    const cards = makeCards(['JK'], 8);
    expect(cards[0]!.isPrintedJoker).toBe(true);
    expect(cards[0]!.rank).toBe(0);
  });

  it('throws on invalid shorthand', () => {
    expect(() => makeCards(['XYZ'], 8)).toThrow('Invalid card shorthand: XYZ');
  });
});
