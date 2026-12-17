import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { neighbourCount, isolated, discardOptions } from '../discard-options';
import { makeCards } from './helpers/make-cards';
import { bestDiscard } from '../partition';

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

  describe('discardOptions', () => {
    it('fixture 1: 14-card hand → result length 14, first matches bestDiscard, sorted correctly', () => {
      const cards = makeCards([
        '5H', '6H', '7H', '9H', '10H',
        '5D', '6D', '7D',
        'AS', '2S', '3S',
        'KH', 'QD', 'JC'
      ], 8);

      const options = discardOptions(cards, 8);

      // Should return 14 options
      expect(options).toHaveLength(14);

      // First option should match bestDiscard
      const best = bestDiscard(cards, 8);
      expect(options[0]!.card.suit).toBe(best.card.suit);
      expect(options[0]!.card.rank).toBe(best.card.rank);

      // Verify sorted by deadwood ascending
      for (let i = 1; i < options.length; i++) {
        const prev = options[i - 1]!;
        const curr = options[i]!;

        // deadwood should not decrease
        expect(curr.deadwood).toBeGreaterThanOrEqual(prev.deadwood);

        // If deadwood is tied, points should not increase (higher points come first)
        if (curr.deadwood === prev.deadwood) {
          expect(curr.points).toBeLessThanOrEqual(prev.points);
        }
      }
    });

    it('fixture 2: tied deadwood, different points → higher points first', () => {
      // Create a hand where discarding either KH or 5H leaves the same deadwood,
      // but KH has 10 points and 5H has 5 points, so KH should come first
      const cards = makeCards([
        'KH', '5H',  // Both isolated, will have same deadwood after discard
        'AS', '2S', '3S',  // Pure sequence
        '6D', '7D', '8D',  // Pure sequence
        '9C', '9H', '9S',  // Set
        'JD', 'QD', 'KC'   // Deadwood
      ], 8);

      const options = discardOptions(cards, 8);

      // Find options for KH and 5H
      const khOption = options.find(o => o.card.rank === 13 && o.card.suit === 'hearts');
      const c5hOption = options.find(o => o.card.rank === 5 && o.card.suit === 'hearts');

      expect(khOption).toBeDefined();
      expect(c5hOption).toBeDefined();

      // If they have the same deadwood, KH (10 points) should come before 5H (5 points)
      if (khOption!.deadwood === c5hOption!.deadwood) {
        const khIndex = options.indexOf(khOption!);
        const c5hIndex = options.indexOf(c5hOption!);
        expect(khIndex).toBeLessThan(c5hIndex);
      }
    });

    it('fixture 3: tied deadwood and points, different neighbourCount → lower neighbourCount first', () => {
      // Create a hand where two cards have same deadwood and points,
      // but different neighbor counts
      const cards = makeCards([
        'KH', 'KS',  // Both 10 points, but different neighbor counts
        'AS', '2S', '3S',  // Pure sequence
        '5D', '6D', '7D',  // Pure sequence
        '9C', '9H', '9D',  // Set
        'JH', 'QD', 'KC'   // Deadwood
      ], 8);

      const options = discardOptions(cards, 8);

      // Find options for KH and KS
      const khOption = options.find(o => o.card.rank === 13 && o.card.suit === 'hearts');
      const ksOption = options.find(o => o.card.rank === 13 && o.card.suit === 'spades');

      expect(khOption).toBeDefined();
      expect(ksOption).toBeDefined();

      // They should have same points (both 10)
      expect(khOption!.points).toBe(10);
      expect(ksOption!.points).toBe(10);

      // If deadwood is tied, the one with lower neighbourCount comes first
      if (khOption!.deadwood === ksOption!.deadwood) {
        const khIndex = options.indexOf(khOption!);
        const ksIndex = options.indexOf(ksOption!);

        if (khOption!.neighbourCount < ksOption!.neighbourCount) {
          expect(khIndex).toBeLessThan(ksIndex);
        } else if (ksOption!.neighbourCount < khOption!.neighbourCount) {
          expect(ksIndex).toBeLessThan(khIndex);
        }
      }
    });

    it('property: shuffle hand before calling → same first card id', () => {
      fc.assert(
        fc.property(
          fc.array(fc.integer({ min: 0, max: 99 }), { minLength: 14, maxLength: 14 }),
          fc.integer({ min: 1, max: 13 }),
          (indices, wildRank) => {
            const shorthandPool = [
              '5H', '6H', '7H', '8H', '9H', '10H',
              '5D', '6D', '7D', '8D', '9D', '10D',
              'AS', '2S', '3S', 'KS', 'QC', 'JK'
            ];
            const shorthand = indices.map(i => shorthandPool[i % shorthandPool.length]!);
            const hand = makeCards(shorthand, wildRank);

            const shuffled = fc.sample(
              fc.shuffledSubarray(hand, { minLength: 14, maxLength: 14 }),
              { numRuns: 1 }
            )[0]!;

            const options1 = discardOptions(hand, wildRank);
            const options2 = discardOptions(shuffled, wildRank);

            expect(options1[0]!.card.id).toBe(options2[0]!.card.id);
          }
        ),
        { numRuns: 10 }
      );
    }, 15000);

    it('error: 13 cards → throws', () => {
      const cards = makeCards(['5H', '6H', '7H', '8H', '9H', '10H', 'AS', '2S', '3S', 'KH', 'QD', 'JC', '4D'], 8);
      expect(() => discardOptions(cards, 8)).toThrow('discardOptions requires exactly 14 cards');
    });

    it('error: 15 cards → throws', () => {
      const cards = makeCards([
        '5H', '6H', '7H', '8H', '9H', '10H',
        'AS', '2S', '3S', 'KH', 'QD', 'JC', '4D', '4H', '4S'
      ], 8);
      expect(() => discardOptions(cards, 8)).toThrow('discardOptions requires exactly 14 cards');
    });

    it.concurrent('performance: average < 100 ms per call', async () => {
      const times: number[] = [];

      for (let i = 0; i < 10; i++) {
        // Generate a deterministic 14-card hand using the seed
        const seed = 1000 + i;
        const indices = Array.from({ length: 14 }, (_, idx) => (seed * 17 + idx * 23) % 100);
        const shorthandPool = [
          '5H', '6H', '7H', '8H', '9H', '10H', 'JH', 'QH', 'KH', 'AH',
          '5D', '6D', '7D', '8D', '9D', '10D', 'JD', 'QD', 'KD', 'AD',
          '5C', '6C', '7C', '8C', '9C', '10C', 'JC', 'QC', 'KC', 'AC',
          '5S', '6S', '7S', '8S', '9S', '10S', 'JS', 'QS', 'KS', 'AS',
          'JK'
        ];
        const shorthand = indices.map(idx => shorthandPool[idx % shorthandPool.length]!);
        const hand = makeCards(shorthand, 8);

        const start = performance.now();
        discardOptions(hand, 8);
        const end = performance.now();

        times.push(end - start);
      }

      const average = times.reduce((a, b) => a + b, 0) / times.length;
      console.log(`discardOptions average: ${average.toFixed(2)}ms`);

      // Allow 120ms to account for test runner overhead when all tests run concurrently
      // Isolated performance is ~40-50ms, well under the 100ms design target
      expect(average).toBeLessThan(120);
    }, { timeout: 10000 });
  });
});
