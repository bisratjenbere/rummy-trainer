import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { getPoints, isWild } from '../card-helpers';
import type { Card } from '../types';

describe('card-helpers', () => {
  describe('getPoints', () => {
    it('fixture 1: printed joker with wildRank 8 → 0', () => {
      const card: Card = {
        id: 'deck1_joker_0',
        deck: 1,
        suit: 'joker',
        rank: 0,
        points: 0,
        isPrintedJoker: true,
        isWildJoker: false,
      };
      expect(getPoints(card, 8)).toBe(0);
    });

    it('fixture 2: 8H with wildRank 8 → 0', () => {
      const card: Card = {
        id: 'deck1_hearts_8',
        deck: 1,
        suit: 'hearts',
        rank: 8,
        points: 0,
        isPrintedJoker: false,
        isWildJoker: true,
      };
      expect(getPoints(card, 8)).toBe(0);
    });

    it('fixture 3: KS with wildRank 8 → 10', () => {
      const card: Card = {
        id: 'deck1_spades_13',
        deck: 1,
        suit: 'spades',
        rank: 13,
        points: 10,
        isPrintedJoker: false,
        isWildJoker: false,
      };
      expect(getPoints(card, 8)).toBe(10);
    });

    it('fixture 4: 5D with wildRank 8 → 5', () => {
      const card: Card = {
        id: 'deck1_diamonds_5',
        deck: 1,
        suit: 'diamonds',
        rank: 5,
        points: 5,
        isPrintedJoker: false,
        isWildJoker: false,
      };
      expect(getPoints(card, 8)).toBe(5);
    });

    it('fixture 5: AH with wildRank 8 → 10', () => {
      const card: Card = {
        id: 'deck1_hearts_1',
        deck: 1,
        suit: 'hearts',
        rank: 1,
        points: 10,
        isPrintedJoker: false,
        isWildJoker: false,
      };
      expect(getPoints(card, 8)).toBe(10);
    });

    it('property: same card and wildRank → same result', () => {
      fc.assert(
        fc.property(
          fc.record({
            id: fc.string(),
            deck: fc.constantFrom(1, 2),
            suit: fc.constantFrom('hearts', 'diamonds', 'clubs', 'spades', 'joker'),
            rank: fc.integer({ min: 0, max: 13 }),
            points: fc.integer({ min: 0, max: 10 }),
            isPrintedJoker: fc.boolean(),
            isWildJoker: fc.boolean(),
          }),
          fc.integer({ min: 1, max: 13 }),
          (card, wildRank) => {
            const result1 = getPoints(card, wildRank);
            const result2 = getPoints(card, wildRank);
            expect(result1).toBe(result2);
          }
        )
      );
    });
  });

  describe('isWild', () => {
    it('fixture 1: printed joker with wildRank 8 → false', () => {
      const card: Card = {
        id: 'deck1_joker_0',
        deck: 1,
        suit: 'joker',
        rank: 0,
        points: 0,
        isPrintedJoker: true,
        isWildJoker: false,
      };
      expect(isWild(card, 8)).toBe(false);
    });

    it('fixture 2: 8H with wildRank 8 → true', () => {
      const card: Card = {
        id: 'deck1_hearts_8',
        deck: 1,
        suit: 'hearts',
        rank: 8,
        points: 0,
        isPrintedJoker: false,
        isWildJoker: true,
      };
      expect(isWild(card, 8)).toBe(true);
    });

    it('fixture 3: KS with wildRank 8 → false', () => {
      const card: Card = {
        id: 'deck1_spades_13',
        deck: 1,
        suit: 'spades',
        rank: 13,
        points: 10,
        isPrintedJoker: false,
        isWildJoker: false,
      };
      expect(isWild(card, 8)).toBe(false);
    });

    it('fixture 4: 5D with wildRank 8 → false', () => {
      const card: Card = {
        id: 'deck1_diamonds_5',
        deck: 1,
        suit: 'diamonds',
        rank: 5,
        points: 5,
        isPrintedJoker: false,
        isWildJoker: false,
      };
      expect(isWild(card, 8)).toBe(false);
    });

    it('property: same card and wildRank → same result', () => {
      fc.assert(
        fc.property(
          fc.record({
            id: fc.string(),
            deck: fc.constantFrom(1, 2),
            suit: fc.constantFrom('hearts', 'diamonds', 'clubs', 'spades', 'joker'),
            rank: fc.integer({ min: 0, max: 13 }),
            points: fc.integer({ min: 0, max: 10 }),
            isPrintedJoker: fc.boolean(),
            isWildJoker: fc.boolean(),
          }),
          fc.integer({ min: 1, max: 13 }),
          (card, wildRank) => {
            const result1 = isWild(card, wildRank);
            const result2 = isWild(card, wildRank);
            expect(result1).toBe(result2);
          }
        )
      );
    });
  });
});
