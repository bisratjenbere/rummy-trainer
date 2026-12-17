import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { neighbourCount, isolated } from '../discard-options';
import { makeCards } from './helpers/make-cards';

describe('discard-options', () => {
  describe('neighbourCount', () => {
    it('fixture 1: KS alone in unrelated cards → 0', () => {
      const cards = makeCards(['KS', '2H', '3D', '5C', '7H'], 8);
      const ks = cards[0]!;
      expect(neighbourCount(ks, cards, 8)).toBe(0);
    });

    it('fixture 2: 6H 7H 8H (wildRank 8) → 6H has 1 neighbor (7H), 7H has 1 neighbor (6H), 8H has 0 neighbors', () => {
      const cards = makeCards(['6H', '7H', '8H'], 8);
      const c6h = cards[0]!;
      const c7h = cards[1]!;
      const c8h = cards[2]!;

      // 6H is near 7H (distance 1), not near 8H (8H is a joker)
      expect(neighbourCount(c6h, cards, 8)).toBe(1);

      // 7H is near 6H (distance 1), not near 8H (8H is a joker)
      expect(neighbourCount(c7h, cards, 8)).toBe(1);

      // 8H is a wild joker, not near anything (jokers don't match via isNearSameSuit)
      expect(neighbourCount(c8h, cards, 8)).toBe(0);
    });

    it('fixture 3: printed joker alone → 0', () => {
      const cards = makeCards(['JK', '5H', '9D'], 8);
      const joker = cards[0]!;
      expect(neighbourCount(joker, cards, 8)).toBe(0);
    });

    it('fixture 4: 9H 9S → each has 1 neighbor (same rank, different suit)', () => {
      const cards = makeCards(['9H', '9S'], 8);
      const c9h = cards[0]!;
      const c9s = cards[1]!;

      expect(neighbourCount(c9h, cards, 8)).toBe(1);
      expect(neighbourCount(c9s, cards, 8)).toBe(1);
    });

    it('property: hand in any order → same result', () => {
      fc.assert(
        fc.property(
          fc.array(fc.integer({ min: 0, max: 99 }), { minLength: 5, maxLength: 14 }),
          fc.integer({ min: 1, max: 13 }),
          (indices, wildRank) => {
            // Create a hand from indices (using modulo to map to actual cards)
            const shorthandPool = [
              '5H', '6H', '7H', '8H', '9H', '10H',
              '5D', '6D', '7D', '8D', '9D', '10D',
              'KS', 'AS', 'JK'
            ];
            const shorthand = indices.map(i => shorthandPool[i % shorthandPool.length]!);
            const hand = makeCards(shorthand, wildRank);

            // Create a deterministic permutation using fc
            const shuffled = fc.sample(
              fc.shuffledSubarray(hand, { minLength: hand.length, maxLength: hand.length }),
              { numRuns: 1 }
            )[0]!;

            // Check that neighbourCount is the same for each card
            for (const card of hand) {
              const count1 = neighbourCount(card, hand, wildRank);
              const count2 = neighbourCount(card, shuffled, wildRank);
              expect(count1).toBe(count2);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('isolated', () => {
    it('fixture 1: KS alone in unrelated cards → isolated = true', () => {
      const cards = makeCards(['KS', '2H', '3D', '5C', '7H'], 8);
      const ks = cards[0]!;
      expect(isolated(ks, cards, 8)).toBe(true);
    });

    it('fixture 2: 6H 7H 8H → 6H and 7H not isolated, 8H (wild) not isolated', () => {
      const cards = makeCards(['6H', '7H', '8H'], 8);
      const c6h = cards[0]!;
      const c7h = cards[1]!;
      const c8h = cards[2]!;

      expect(isolated(c6h, cards, 8)).toBe(false); // has neighbor 7H
      expect(isolated(c7h, cards, 8)).toBe(false); // has neighbor 6H
      expect(isolated(c8h, cards, 8)).toBe(false); // wild joker, never isolated
    });

    it('fixture 3: printed joker alone → isolated = false', () => {
      const cards = makeCards(['JK', '5H', '9D'], 8);
      const joker = cards[0]!;
      expect(isolated(joker, cards, 8)).toBe(false);
    });

    it('fixture 4: wild-rank card alone → isolated = false', () => {
      const cards = makeCards(['8H', '2D', 'KC'], 8);
      const c8h = cards[0]!;
      expect(isolated(c8h, cards, 8)).toBe(false);
    });

    it('property: hand in any order → same result', () => {
      fc.assert(
        fc.property(
          fc.array(fc.integer({ min: 0, max: 99 }), { minLength: 5, maxLength: 14 }),
          fc.integer({ min: 1, max: 13 }),
          (indices, wildRank) => {
            const shorthandPool = [
              '5H', '6H', '7H', '8H', '9H', '10H',
              '5D', '6D', '7D', '8D', '9D', '10D',
              'KS', 'AS', 'JK'
            ];
            const shorthand = indices.map(i => shorthandPool[i % shorthandPool.length]!);
            const hand = makeCards(shorthand, wildRank);

            const shuffled = fc.sample(
              fc.shuffledSubarray(hand, { minLength: hand.length, maxLength: hand.length }),
              { numRuns: 1 }
            )[0]!;

            for (const card of hand) {
              const iso1 = isolated(card, hand, wildRank);
              const iso2 = isolated(card, shuffled, wildRank);
              expect(iso1).toBe(iso2);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
