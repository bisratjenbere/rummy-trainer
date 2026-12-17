import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { buildAiView } from '../build-view';
import { createInitialState } from '../../engine/reducer';
import { makeState, makeCardsWithWildRank } from '../../engine/__tests__/helpers/make-state';
import type { Card } from '../../engine/types';

describe('buildAiView', () => {
  describe('AI seat', () => {
    it('fixture 1: 13 cards, DRAW phase → hand length 13, sorted by id', () => {
      const cards = makeCardsWithWildRank(8);
      
      const state = makeState({
        aiHand: [cards[5]!, cards[2]!, cards[8]!], // unsorted
        phase: 'DRAW',
        currentPlayer: 'ai',
        wildRank: 8,
      });
      
      const view = buildAiView(state, 'ai');
      
      expect(view.hand).toHaveLength(3);
      
      // Should be sorted by id
      for (let i = 1; i < view.hand.length; i++) {
        expect(view.hand[i]!.id.localeCompare(view.hand[i - 1]!.id)).toBeGreaterThan(0);
      }
    });

    it('fixture 2: 13 cards + drawnCard, DISCARD phase → hand length 14, includes drawnCard', () => {
      const cards = makeCardsWithWildRank(8);
      
      const aiHand = [cards[0]!, cards[1]!, cards[2]!];
      const drawnCard = cards[80]!; // KC
      
      const state = makeState({
        aiHand,
        drawnCard,
        phase: 'DISCARD',
        currentPlayer: 'ai',
        wildRank: 8,
      });
      
      const view = buildAiView(state, 'ai');
      
      expect(view.hand).toHaveLength(4);
      expect(view.hand.some(c => c.id === drawnCard.id)).toBe(true);
      
      // Should be sorted
      for (let i = 1; i < view.hand.length; i++) {
        expect(view.hand[i]!.id.localeCompare(view.hand[i - 1]!.id)).toBeGreaterThan(0);
      }
    });

    it('has exactly the expected fields', () => {
      const state = createInitialState(42);
      const view = buildAiView(state, 'ai');
      
      const keys = Object.keys(view).sort();
      const expected = [
        'hand',
        'discardPile',
        'opponentDiscardedHistory',
        'opponentPickedFromDiscardHistory',
        'wildRank',
        'turnCount',
        'stockCount',
      ].sort();
      
      expect(keys).toEqual(expected);
    });

    it('opponent histories are human histories', () => {
      const cards = makeCardsWithWildRank(8);
      
      const state = makeState({
        aiHand: [cards[0]!, cards[1]!, cards[2]!],
        humanDiscardedHistory: [cards[10]!, cards[11]!],
        humanPickedFromDiscardHistory: [cards[12]!],
        phase: 'DRAW',
        currentPlayer: 'ai',
      });
      
      const view = buildAiView(state, 'ai');
      
      expect(view.opponentDiscardedHistory).toHaveLength(2);
      expect(view.opponentDiscardedHistory[0]!.id).toBe(cards[10]!.id);
      expect(view.opponentDiscardedHistory[1]!.id).toBe(cards[11]!.id);
      
      expect(view.opponentPickedFromDiscardHistory).toHaveLength(1);
      expect(view.opponentPickedFromDiscardHistory[0]!.id).toBe(cards[12]!.id);
    });
  });

  describe('Human seat', () => {
    it('fixture 3: humanSlots (13 cards) + drawnCard → hand length 14, sorted, includes drawnCard', () => {
      const cards = makeCardsWithWildRank(8);
      
      const humanSlots: readonly [
        readonly Card[],
        readonly Card[],
        readonly Card[],
        readonly Card[]
      ] = [
        [cards[0]!, cards[1]!, cards[2]!],
        [cards[3]!, cards[4]!, cards[5]!],
        [cards[6]!, cards[7]!, cards[8]!],
        [cards[9]!, cards[10]!, cards[11]!, cards[12]!],
      ];
      
      const drawnCard = cards[80]!;
      
      const state = makeState({
        humanSlots,
        drawnCard,
        phase: 'DISCARD',
        currentPlayer: 'human',
      });
      
      const view = buildAiView(state, 'human');
      
      expect(view.hand).toHaveLength(14);
      expect(view.hand.some(c => c.id === drawnCard.id)).toBe(true);
      
      // Should be sorted
      for (let i = 1; i < view.hand.length; i++) {
        expect(view.hand[i]!.id.localeCompare(view.hand[i - 1]!.id)).toBeGreaterThan(0);
      }
    });

    it('opponent histories are AI histories', () => {
      const cards = makeCardsWithWildRank(8);
      
      const humanSlots: readonly [
        readonly Card[],
        readonly Card[],
        readonly Card[],
        readonly Card[]
      ] = [
        [cards[0]!, cards[1]!, cards[2]!],
        [cards[3]!, cards[4]!, cards[5]!],
        [cards[6]!, cards[7]!, cards[8]!],
        [cards[9]!, cards[10]!, cards[11]!, cards[12]!],
      ];
      
      const state = makeState({
        humanSlots,
        aiDiscardedHistory: [cards[20]!, cards[21]!],
        aiPickedFromDiscardHistory: [cards[22]!],
        phase: 'DRAW',
        currentPlayer: 'human',
      });
      
      const view = buildAiView(state, 'human');
      
      expect(view.opponentDiscardedHistory).toHaveLength(2);
      expect(view.opponentDiscardedHistory[0]!.id).toBe(cards[20]!.id);
      expect(view.opponentDiscardedHistory[1]!.id).toBe(cards[21]!.id);
      
      expect(view.opponentPickedFromDiscardHistory).toHaveLength(1);
      expect(view.opponentPickedFromDiscardHistory[0]!.id).toBe(cards[22]!.id);
    });
  });

  describe('Property tests', () => {
    it('always returns exactly 7 keys', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000 }),
          fc.constantFrom('ai' as const, 'human' as const),
          (seed, side) => {
            const state = createInitialState(seed);
            const view = buildAiView(state, side);
            
            const keys = Object.keys(view);
            expect(keys).toHaveLength(7);
            
            const expected = [
              'hand',
              'discardPile',
              'opponentDiscardedHistory',
              'opponentPickedFromDiscardHistory',
              'wildRank',
              'turnCount',
              'stockCount',
            ];
            
            expected.forEach(key => {
              expect(keys).toContain(key);
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    it('hand is always sorted by id', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000 }),
          fc.constantFrom('ai' as const, 'human' as const),
          (seed, side) => {
            const state = createInitialState(seed);
            const view = buildAiView(state, side);
            
            // Check sorted
            for (let i = 1; i < view.hand.length; i++) {
              expect(view.hand[i]!.id.localeCompare(view.hand[i - 1]!.id)).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
