import { describe, it, expect } from 'vitest';
import { buildAiView } from '../build-view';
import { decideDraw } from '../decide-draw';
import { AI_PROFILES } from '../profiles';
import { createInitialState } from '../../engine/reducer';
import type { GameState } from '../../engine/types';

describe('Information Leak Tests', () => {
  describe('Object.keys enforcement', () => {
    const expectedKeys = [
      'hand',
      'discardPile',
      'opponentDiscardedHistory',
      'opponentPickedFromDiscardHistory',
      'wildRank',
      'turnCount',
      'stockCount',
      'drawnCard',
    ];

    it('buildAiView for AI seat returns exact expected keys', () => {
      const state = createInitialState(100);
      const view = buildAiView(state, 'ai');
      const keys = Object.keys(view);

      expect(keys.sort()).toEqual(expectedKeys.sort());

      // Verify hand is 13 cards, drawnCard is null in DRAW phase
      expect(view.hand).toHaveLength(13);
      expect(view.drawnCard).toBeNull();
    });

    it('buildAiView for human seat returns exact expected keys', () => {
      const state = createInitialState(200);
      const view = buildAiView(state, 'human');
      const keys = Object.keys(view);

      expect(keys.sort()).toEqual(expectedKeys.sort());

      // Verify hand is 13 cards, drawnCard is null in DRAW phase
      expect(view.hand).toHaveLength(13);
      expect(view.drawnCard).toBeNull();
    });

    it('view never includes opponent drawnCard for AI seat', () => {
      const state = createInitialState(300);
      const view = buildAiView(state, 'ai');

      // Check that view has no access to drawnCard beyond its own
      expect(view).not.toHaveProperty('opponentDrawnCard');
      expect(Object.keys(view)).not.toContain('opponentDrawnCard');

      // drawnCard is AI's own card, not opponent's
      expect(view.drawnCard).toBeNull(); // null in DRAW phase
    });

    it('view never includes opponent drawnCard for human seat', () => {
      const state = createInitialState(400);
      const view = buildAiView(state, 'human');

      expect(view).not.toHaveProperty('opponentDrawnCard');
      expect(Object.keys(view)).not.toContain('opponentDrawnCard');

      // drawnCard is human's own card, not opponent's
      expect(view.drawnCard).toBeNull(); // null in DRAW phase
    });
  });

  describe('ESLint rule: no GameState import', () => {
    it('decide-draw.ts does not import GameState', async () => {
      const fs = await import('fs/promises');
      const path = await import('path');
      const filePath = path.join(process.cwd(), 'src/ai/decide-draw.ts');
      const content = await fs.readFile(filePath, 'utf-8');

      expect(content).not.toMatch(/import.*GameState/);
    });

    it('decide-discard.ts does not import GameState', async () => {
      const fs = await import('fs/promises');
      const path = await import('path');
      const filePath = path.join(process.cwd(), 'src/ai/decide-discard.ts');
      const content = await fs.readFile(filePath, 'utf-8');

      expect(content).not.toMatch(/import.*GameState/);
    });
  });

  describe('State-level invariance', () => {
    it('swapping opponent hand produces deep-equal view and identical decisions', () => {
      // Use initial DRAW state (13 cards in AI hand, no drawnCard)
      const state = createInitialState(500);

      // Build view for AI
      const view1 = buildAiView(state, 'ai');

      // Swap opponent (human) hand with 13 cards from stock
      // Keep 106 distinct cards total
      const newHumanSlots = [
        state.stock.slice(0, 3),
        state.stock.slice(3, 6),
        state.stock.slice(6, 9),
        state.stock.slice(9, 13),
      ] as const;

      const modifiedState: GameState = {
        ...state,
        humanSlots: newHumanSlots,
      };

      const view2 = buildAiView(modifiedState, 'ai');

      // Views should be deep equal (opponent hand is hidden)
      expect(view1).toEqual(view2);

      // decideDraw decisions should be identical
      const drawDecision1 = decideDraw(view1, AI_PROFILES.NORMAL);
      const drawDecision2 = decideDraw(view2, AI_PROFILES.NORMAL);
      expect(drawDecision1).toEqual(drawDecision2);
    });

    it('reordering stock produces deep-equal view and identical decisions', () => {
      // Use initial DRAW state
      const state = createInitialState(600);

      const view1 = buildAiView(state, 'ai');

      // Reorder stock (keeping 106 distinct cards, stockCount unchanged)
      const reorderedStock = [...state.stock].reverse();

      const modifiedState: GameState = {
        ...state,
        stock: reorderedStock,
      };

      const view2 = buildAiView(modifiedState, 'ai');

      // Views should be deep equal (stock order is hidden, only stockCount exposed)
      expect(view1).toEqual(view2);

      // decideDraw decisions should be identical
      const drawDecision1 = decideDraw(view1, AI_PROFILES.NORMAL);
      const drawDecision2 = decideDraw(view2, AI_PROFILES.NORMAL);
      expect(drawDecision1).toEqual(drawDecision2);
    });

    it('swapping opponent hand for human seat produces identical decisions', () => {
      const state = createInitialState(700);

      const view1 = buildAiView(state, 'human');

      // Swap opponent (AI) hand with 13 cards from stock
      const newAiHand = state.stock.slice(0, 13);

      const modifiedState: GameState = {
        ...state,
        aiHand: newAiHand,
      };

      const view2 = buildAiView(modifiedState, 'human');

      expect(view1).toEqual(view2);

      const drawDecision1 = decideDraw(view1, AI_PROFILES.NORMAL);
      const drawDecision2 = decideDraw(view2, AI_PROFILES.NORMAL);
      expect(drawDecision1).toEqual(drawDecision2);
    });

    it('changing opponent drawnCard does not affect AI view', () => {
      const state = createInitialState(800);

      // Initial state: AI is in DRAW phase, no drawnCard yet
      const view1 = buildAiView(state, 'ai');

      // Modify drawnCard (simulating opponent drew a card)
      const modifiedState: GameState = {
        ...state,
        drawnCard: state.stock[0] ?? null,
        currentPlayer: 'human',
      };

      const view2 = buildAiView(modifiedState, 'ai');

      // Views should be equal (opponent's drawnCard is never included)
      expect(view1).toEqual(view2);
    });
  });

  describe('Multiple random states', () => {
    it('opponent hand swap preserves decisions across 20 random states', () => {
      for (let seed = 1000; seed < 1020; seed++) {
        const state = createInitialState(seed);
        const view1 = buildAiView(state, 'ai');

        // Swap opponent hand
        const newHumanSlots = [
          state.stock.slice(0, 3),
          state.stock.slice(3, 6),
          state.stock.slice(6, 9),
          state.stock.slice(9, 13),
        ] as const;

        const modifiedState: GameState = {
          ...state,
          humanSlots: newHumanSlots,
        };

        const view2 = buildAiView(modifiedState, 'ai');

        expect(view1).toEqual(view2);

        const drawDec1 = decideDraw(view1, AI_PROFILES.NORMAL);
        const drawDec2 = decideDraw(view2, AI_PROFILES.NORMAL);
        expect(drawDec1).toEqual(drawDec2);
      }
    });

    it('stock reorder preserves decisions across 20 random states', () => {
      for (let seed = 2000; seed < 2020; seed++) {
        const state = createInitialState(seed);
        const view1 = buildAiView(state, 'ai');

        const shuffledStock = [...state.stock].sort(() => 0.5 - Math.random());

        const modifiedState: GameState = {
          ...state,
          stock: shuffledStock,
        };

        const view2 = buildAiView(modifiedState, 'ai');

        expect(view1).toEqual(view2);

        const drawDec1 = decideDraw(view1, AI_PROFILES.NORMAL);
        const drawDec2 = decideDraw(view2, AI_PROFILES.NORMAL);
        expect(drawDec1).toEqual(drawDec2);
      }
    });
  });
});
