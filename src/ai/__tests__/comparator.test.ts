import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { compareScoredOptions, type ScoredOption } from '../comparator';
import { makeCards } from '../../engine/__tests__/helpers/make-cards';
import { discardOptions } from '../../engine/discard-options';

describe('compareScoredOptions', () => {
  describe('Property tests', () => {
    it('antisymmetry: compare(a, b) === -compare(b, a)', () => {
      const cards = makeCards([
        '5H', '6H', '7H', '8H', '9H', '10H', 'JH', 'QH', 'KH', 'AH', '2D', '3D', '4D', '5D'
      ], 8);
      const options = discardOptions(cards, 8);

      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 100 }),
          fc.integer({ min: 0, max: 100 }),
          fc.integer({ min: 0, max: 1 }),
          fc.integer({ min: 0, max: 1 }),
          (scoreA, scoreB, feedA, safeA) => {
            const a: ScoredOption = {
              option: options[0]!,
              score: scoreA,
              feedRisk: feedA,
              safe: safeA,
            };

            const b: ScoredOption = {
              option: options[1]!,
              score: scoreB,
              feedRisk: 0,
              safe: 0,
            };

            const ab = compareScoredOptions(a, b);
            const ba = compareScoredOptions(b, a);

            expect(Math.sign(ab)).toBe(-Math.sign(ba));
          }
        ),
        { numRuns: 50 }
      );
    });

    it('identity: compare(a, a) === 0', () => {
      const cards = makeCards([
        '5H', '6H', '7H', '8H', '9H', '10H', 'JH', 'QH', 'KH', 'AH', '2D', '3D', '4D', '5D'
      ], 8);
      const options = discardOptions(cards, 8);

      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 100 }),
          fc.integer({ min: 0, max: 1 }),
          fc.integer({ min: 0, max: 1 }),
          (score, feed, safe) => {
            const a: ScoredOption = {
              option: options[0]!,
              score,
              feedRisk: feed,
              safe,
            };

            expect(compareScoredOptions(a, a)).toBe(0);
          }
        ),
        { numRuns: 50 }
      );
    });

    it('uniqueness: different card ids never compare equal', () => {
      const cards = makeCards([
        '5H', '6H', '7H', '8H', '9H', '10H', 'JH', 'QH', 'KH', 'AH', '2D', '3D', '4D', '5D'
      ], 8);
      const options = discardOptions(cards, 8);

      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 100 }),
          (score) => {
            // Create two scored options with same score but different cards
            const a: ScoredOption = {
              option: options[0]!,
              score,
              feedRisk: 0,
              safe: 0,
            };

            const b: ScoredOption = {
              option: options[1]!,
              score, // same score
              feedRisk: 0,
              safe: 0,
            };

            // Should not be equal (different card ids)
            expect(compareScoredOptions(a, b)).not.toBe(0);
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('Fixture tests', () => {
    it('lower score comes first', () => {
      const cards = makeCards(['5H', '6H', '7H', '8H', '9H', '10H', 'JH', 'QH', 'KH', 'AH', '2D', '3D', '4D', '5D'], 8);
      const options = discardOptions(cards, 8);

      const a: ScoredOption = {
        option: options[0]!,
        score: 10,
        feedRisk: 0,
        safe: 0,
      };

      const b: ScoredOption = {
        option: options[1]!,
        score: 15,
        feedRisk: 0,
        safe: 0,
      };

      expect(compareScoredOptions(a, b)).toBeLessThan(0);
      expect(compareScoredOptions(b, a)).toBeGreaterThan(0);
    });

    it('same score: higher points comes first', () => {
      const cards = makeCards(['KH', '5H', '6H', '7H', '8H', '9H', '10H', 'JH', 'QH', 'AH', '2D', '3D', '4D', '5D'], 8);
      const options = discardOptions(cards, 8);

      // Find options with 10 points (K) and 5 points
      const kOption = options.find(o => o.card.rank === 13)!;
      const c5Option = options.find(o => o.card.rank === 5)!;

      const a: ScoredOption = {
        option: kOption,
        score: 10,
        feedRisk: 0,
        safe: 0,
      };

      const b: ScoredOption = {
        option: c5Option,
        score: 10, // same score
        feedRisk: 0,
        safe: 0,
      };

      // K (10 points) should come before 5 (5 points)
      expect(compareScoredOptions(a, b)).toBeLessThan(0);
    });

    it('same score and points: lower neighbourCount comes first', () => {
      const cards = makeCards(['5H', '6H', '7H', '8H', '9H', '10H', 'JH', 'QH', 'KH', 'AH', '2D', '3D', '4D', '5D'], 8);
      const options = discardOptions(cards, 8);

      // Create two scored options with explicit neighbourCounts for testing
      const optionA = options[0]!;
      const optionB = options[1]!;

      const a: ScoredOption = {
        option: { ...optionA, neighbourCount: 0 },
        score: 10,
        feedRisk: 0,
        safe: 0,
      };

      const b: ScoredOption = {
        option: { ...optionB, points: a.option.points, neighbourCount: 2 }, // same points, higher neighbourCount
        score: 10, // same score
        feedRisk: 0,
        safe: 0,
      };

      // Lower neighbourCount should come first
      expect(compareScoredOptions(a, b)).toBeLessThan(0);
    });

    it('same score, points, neighbourCount: lower id comes first', () => {
      const cards = makeCards(['5H', '5D', '6H', '7H', '8H', '9H', '10H', 'JH', 'QH', 'KH', 'AH', '2D', '3D', '4D'], 8);
      const options = discardOptions(cards, 8);

      // Find two options with same points
      const optionA = options.find(o => o.card.rank === 5 && o.card.suit === 'diamonds');
      const optionB = options.find(o => o.card.rank === 5 && o.card.suit === 'hearts');

      if (optionA && optionB) {
        const a: ScoredOption = {
          option: optionA,
          score: 10,
          feedRisk: 0,
          safe: 0,
        };

        const b: ScoredOption = {
          option: optionB,
          score: 10,
          feedRisk: 0,
          safe: 0,
        };

        // Lower id comes first
        const result = compareScoredOptions(a, b);
        expect(result).not.toBe(0); // Should not be equal
        expect(Math.sign(result)).toBe(optionA.card.id < optionB.card.id ? -1 : 1);
      }
    });
  });
});
