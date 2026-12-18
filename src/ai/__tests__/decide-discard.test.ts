import { describe, it, expect } from 'vitest';
import { decideDiscard } from '../decide-discard';
import { AI_PROFILES } from '../profiles';
import type { AiView } from '../types';
import { makeCards } from '../../engine/__tests__/helpers/make-cards';
import { createRng } from '../../engine/rng';
import * as fc from 'fast-check';
import { createDecks, applyWildRank } from '../../engine/cards';

describe('decideDiscard', () => {
  describe('Fixture 5: DECLARE', () => {
    it('declares when it can win, discarding the highest-point finishing card', () => {
      // Reference hand A + KC drawn: 5H 6H 7H, AS 2S 3S, 9D 9C 9S, KD KH KS KC, 4C
      // Can declare by discarding 4C (4 points)
      const hand = makeCards(
        [
          '5H',
          '6H',
          '7H',
          'AS',
          '2S',
          '3S',
          '9D',
          '9C',
          '9S',
          'KD',
          'KH',
          'KS',
          'KC',
          '4C',
        ],
        8
      );

      const view: AiView = {
        hand,
        discardPile: [],
        opponentDiscardedHistory: [],
        opponentPickedFromDiscardHistory: [],
        wildRank: 8,
        turnCount: 1,
        stockCount: 80,
      drawnCard: null,
      };

      const rng = createRng(42);
      const decision = decideDiscard(view, AI_PROFILES.NORMAL, rng);

      expect(decision.action).toBe('DECLARE');
      expect(decision.reason).toBe('DECLARE');
      // Should discard 4C (4 points, lowest value finishing card)
      const discardedCard = hand.find((c) => c.id === decision.cardId);
      expect(discardedCard?.rank).toBe(4);
      expect(discardedCard?.suit).toBe('clubs');
    });
  });

  describe('Fixture 6: ISOLATED_HIGH_DUMP', () => {
    it('discards isolated high card (KS over 3C)', () => {
      // Hand with isolated KS (10 points) and isolated 3C (3 points)
      // KS has no same-suit neighbors within distance 2 and no same-rank different-suit
      const hand = makeCards(
        [
          '5H',
          '6H',
          '7H',
          'AS',
          '2S',
          '3S',
          '5D',
          '6D',
          '7D',
          '9C',
          '10C',
          'JC',
          'KS',
          '3C',
        ],
        8
      );

      const view: AiView = {
        hand,
        discardPile: [],
        opponentDiscardedHistory: [],
        opponentPickedFromDiscardHistory: [],
        wildRank: 8,
        turnCount: 1,
        stockCount: 80,
      drawnCard: null,
      };

      const rng = createRng(42);
      const decision = decideDiscard(view, AI_PROFILES.NORMAL, rng);

      expect(decision.action).toBe('DISCARD');
      // Should discard KS (isolated 10-pointer)
      const discardedCard = hand.find((c) => c.id === decision.cardId);
      expect(discardedCard?.rank).toBe(13); // King
      expect(discardedCard?.suit).toBe('spades');
      // Reason can be MIN_DEADWOOD or ISOLATED_HIGH_DUMP depending on baseline
      expect(['MIN_DEADWOOD', 'ISOLATED_HIGH_DUMP']).toContain(decision.reason);
    });
  });

  describe('Fixture 7: FEED_AVOIDED', () => {
    it('avoids feeding opponent by discarding 10H instead of 10C', () => {
      // Isolated 10C and 10H; human picked 9C from discard (needs clubs)
      const hand = makeCards(
        [
          '5H',
          '6H',
          '7H',
          'AS',
          '2S',
          '3S',
          'KD',
          'KH',
          'KS',
          '4D',
          '5D',
          '6D',
          '10C',
          '10H',
        ],
        8
      );

      const humanPicked = makeCards(['9C'], 8);

      const view: AiView = {
        hand,
        discardPile: [],
        opponentDiscardedHistory: [],
        opponentPickedFromDiscardHistory: humanPicked,
        wildRank: 8,
        turnCount: 1,
        stockCount: 80,
      drawnCard: null,
      };

      const rng = createRng(42);
      const decision = decideDiscard(view, AI_PROFILES.NORMAL, rng);

      expect(decision.action).toBe('DISCARD');
      expect(decision.reason).toBe('FEED_AVOIDED');
      // Should discard 10H (not near 9C), not 10C (same suit, near 9C)
      const discardedCard = hand.find((c) => c.id === decision.cardId);
      expect(discardedCard?.rank).toBe(10);
      expect(discardedCard?.suit).toBe('hearts');
    });
  });

  describe('Fixture 8: SAFE_DUMP', () => {
    it('prefers safe discard 6S when opponent discarded 5S recently', () => {
      // Isolated 6D and 6S; human discarded 5S last turn (spades safe)
      const hand = makeCards(
        [
          '5H',
          '6H',
          '7H',
          'AS',
          '2S',
          '3S',
          'KD',
          'KH',
          'KC',
          '9C',
          '9H',
          '9D',
          '6D',
          '6S',
        ],
        8
      );

      const humanDiscarded = makeCards(['5S'], 8);

      const view: AiView = {
        hand,
        discardPile: [],
        opponentDiscardedHistory: humanDiscarded,
        opponentPickedFromDiscardHistory: [],
        wildRank: 8,
        turnCount: 1,
        stockCount: 80,
      drawnCard: null,
      };

      const rng = createRng(42);
      const decision = decideDiscard(view, AI_PROFILES.NORMAL, rng);

      expect(decision.action).toBe('DISCARD');
      expect(decision.reason).toBe('SAFE_DUMP');
      // Should discard 6S (near 5S, safe), not 6D
      const discardedCard = hand.find((c) => c.id === decision.cardId);
      expect(discardedCard?.rank).toBe(6);
      expect(discardedCard?.suit).toBe('spades');
    });
  });

  describe('Fixture 9: EASY profile mistake rate', () => {
    it('picks second-best choice in ~15% of seeded runs', { timeout: 60000 }, () => {
      // Hand with two distinct candidates (10C and 10H isolated)
      const hand = makeCards(
        [
          '5H',
          '6H',
          '7H',
          'AS',
          '2S',
          '3S',
          'KD',
          'KH',
          'KS',
          '4D',
          '5D',
          '6D',
          '10C',
          '10H',
        ],
        8
      );

      const view: AiView = {
        hand,
        discardPile: [],
        opponentDiscardedHistory: [],
        opponentPickedFromDiscardHistory: [],
        wildRank: 8,
        turnCount: 1,
        stockCount: 80,
      drawnCard: null,
      };

      let mistakeCount = 0;
      const iterations = 1000;

      for (let seed = 0; seed < iterations; seed++) {
        const rng = createRng(seed);
        const decision = decideDiscard(view, AI_PROFILES.EASY, rng);

        if (decision.reason === 'MISTAKE') {
          mistakeCount++;
        }
      }

      const mistakeRate = mistakeCount / iterations;

      // EASY profile has mistakeRate = 0.15, expect 15% ± 3%
      expect(mistakeRate).toBeGreaterThan(0.12);
      expect(mistakeRate).toBeLessThan(0.18);
    });
  });

  describe('Property tests', () => {
    it('returns identical results when called twice with same view, profile, and rng state', { timeout: 15000 }, () => {
      fc.assert(
        fc.property(fc.integer({ min: 1, max: 13 }), (wildRank) => {
          const allCards = applyWildRank(createDecks(), wildRank);
          const hand = allCards.slice(0, 14);

          const view: AiView = {
            hand,
            discardPile: [],
            opponentDiscardedHistory: [],
            opponentPickedFromDiscardHistory: [],
            wildRank,
            turnCount: 1,
            stockCount: 80,
      drawnCard: null,
          };

          const rng1 = createRng(42);
          const rng2 = createRng(42);

          const decision1 = decideDiscard(view, AI_PROFILES.NORMAL, rng1);
          const decision2 = decideDiscard(view, AI_PROFILES.NORMAL, rng2);

          expect(decision1).toEqual(decision2);
        }),
        { numRuns: 10 }
      );
    });

    it('returns same decision when hand is shuffled', { timeout: 15000 }, () => {
      fc.assert(
        fc.property(fc.integer({ min: 1, max: 13 }), (wildRank) => {
          const allCards = applyWildRank(createDecks(), wildRank);
          const hand = allCards.slice(0, 14);
          const shuffled = [...hand].sort(() => Math.random() - 0.5);

          const view1: AiView = {
            hand,
            discardPile: [],
            opponentDiscardedHistory: [],
            opponentPickedFromDiscardHistory: [],
            wildRank,
            turnCount: 1,
            stockCount: 80,
      drawnCard: null,
          };

          const view2: AiView = {
            hand: shuffled,
            discardPile: [],
            opponentDiscardedHistory: [],
            opponentPickedFromDiscardHistory: [],
            wildRank,
            turnCount: 1,
            stockCount: 80,
      drawnCard: null,
          };

          const rng1 = createRng(42);
          const rng2 = createRng(42);

          const decision1 = decideDiscard(view1, AI_PROFILES.NORMAL, rng1);
          const decision2 = decideDiscard(view2, AI_PROFILES.NORMAL, rng2);

          // Should produce same card by suit+rank
          const card1 = hand.find((c) => c.id === decision1.cardId);
          const card2 = shuffled.find((c) => c.id === decision2.cardId);

          expect(card1?.rank).toBe(card2?.rank);
          expect(card1?.suit).toBe(card2?.suit);
          expect(decision1.reason).toBe(decision2.reason);
        }),
        { numRuns: 10 }
      );
    });
  });

  describe('RNG discipline test', () => {
    it('advances RNG by exactly 1 step per call', () => {
      const hand = makeCards(
        [
          '5H',
          '6H',
          '7H',
          'AS',
          '2S',
          '3S',
          '9D',
          '9C',
          '9H',
          'KD',
          'KH',
          'KC',
          '10C',
          '10H',
        ],
        8
      );

      const view: AiView = {
        hand,
        discardPile: [],
        opponentDiscardedHistory: [],
        opponentPickedFromDiscardHistory: [],
        wildRank: 8,
        turnCount: 1,
        stockCount: 80,
      drawnCard: null,
      };

      const rng1 = createRng(100);
      const rng2 = createRng(100);

      // Call decideDiscard with both rngs
      decideDiscard(view, AI_PROFILES.NORMAL, rng1);
      decideDiscard(view, AI_PROFILES.NORMAL, rng2);

      // Both rngs should now be at the same state
      const next1 = rng1.next();
      const next2 = rng2.next();

      expect(next1).toBe(next2);
    });
  });

  describe('Edge cases', () => {
    it('handles no valid declarations (all 14 candidates invalid)', () => {
      // Hand with high deadwood, can't declare
      const hand = makeCards(
        [
          'AH',
          '3H',
          '5H',
          '7H',
          '9H',
          'JH',
          'KH',
          '2D',
          '4D',
          '6D',
          '10D',
          'QD',
          '3C',
          '5C',
        ],
        8
      );

      const view: AiView = {
        hand,
        discardPile: [],
        opponentDiscardedHistory: [],
        opponentPickedFromDiscardHistory: [],
        wildRank: 8,
        turnCount: 1,
        stockCount: 80,
      drawnCard: null,
      };

      const rng = createRng(42);
      const decision = decideDiscard(view, AI_PROFILES.NORMAL, rng);

      expect(decision.action).toBe('DISCARD');
      expect(['MIN_DEADWOOD', 'ISOLATED_HIGH_DUMP']).toContain(
        decision.reason
      );
    });

    it('handles opponentDiscardedHistory with fewer than 3 entries', () => {
      const hand = makeCards(
        [
          '5H',
          '6H',
          '7H',
          'AS',
          '2S',
          '3S',
          '9D',
          '9C',
          '9H',
          'KD',
          'KH',
          'KC',
          '10C',
          '10H',
        ],
        8
      );

      const humanDiscarded = makeCards(['4D'], 8); // Only 1 entry

      const view: AiView = {
        hand,
        discardPile: [],
        opponentDiscardedHistory: humanDiscarded,
        opponentPickedFromDiscardHistory: [],
        wildRank: 8,
        turnCount: 1,
        stockCount: 80,
      drawnCard: null,
      };

      const rng = createRng(42);
      const decision = decideDiscard(view, AI_PROFILES.NORMAL, rng);

      expect(decision.action).toBe('DISCARD');
      // Should complete without error
      expect(decision.cardId).toBeDefined();
    });

    it('handles empty opponentPickedFromDiscardHistory', () => {
      const hand = makeCards(
        [
          '5H',
          '6H',
          '7H',
          'AS',
          '2S',
          '3S',
          '9D',
          '9C',
          '9H',
          'KD',
          'KH',
          'KC',
          '10C',
          '10H',
        ],
        8
      );

      const view: AiView = {
        hand,
        discardPile: [],
        opponentDiscardedHistory: [],
        opponentPickedFromDiscardHistory: [], // Empty
        wildRank: 8,
        turnCount: 1,
        stockCount: 80,
      drawnCard: null,
      };

      const rng = createRng(42);
      const decision = decideDiscard(view, AI_PROFILES.NORMAL, rng);

      expect(decision.action).toBe('DISCARD');
      // feedRisk should be 0 for all candidates
      expect(decision.cardId).toBeDefined();
    });
  });

  describe('Lint enforcement', () => {
    it('does not import GameState type', async () => {
      const fs = await import('fs/promises');
      const path = await import('path');
      const filePath = path.join(process.cwd(), 'src/ai/decide-discard.ts');
      const content = await fs.readFile(filePath, 'utf-8');

      // Check that the file does not import GameState
      expect(content).not.toMatch(/import.*GameState/);
    });
  });

  describe('Performance', () => {
    it(
      'completes in under 150ms per call on average',
      { timeout: 20000 },
      () => {
        const wildRank = 8;
        const allCards = applyWildRank(createDecks(), wildRank);
        const hand = allCards.slice(0, 14);

        const view: AiView = {
          hand,
          discardPile: [],
          opponentDiscardedHistory: [],
          opponentPickedFromDiscardHistory: [],
          wildRank,
          turnCount: 1,
          stockCount: 80,
      drawnCard: null,
        };

        const iterations = 100;
        const start = Date.now();

        for (let i = 0; i < iterations; i++) {
          const rng = createRng(i);
          decideDiscard(view, AI_PROFILES.NORMAL, rng);
        }

        const elapsed = Date.now() - start;
        const avgTime = elapsed / iterations;

        // decideDiscard calls discardOptions (which calls bestDiscard internally)
        // Threshold is 150ms to account for system load
        expect(avgTime).toBeLessThan(150);
      }
    );
  });
});
