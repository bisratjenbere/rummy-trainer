import { describe, it, expect } from 'vitest';
import { reduce, createInitialState } from '../reducer';
import { arrangeHand } from '../arrange';
import { makeState, makeCardsWithWildRank } from './helpers/make-state';
import type { Card } from '../types';

describe('AUTO_ARRANGE action', () => {
  it('fixture 1: 13 cards in humanSlots, drawnCard null → slots rearranged', () => {
    const cards = makeCardsWithWildRank(8);

    // Create a sub-optimal arrangement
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
      drawnCard: null,
      phase: 'DISCARD',
      currentPlayer: 'human',
    });

    const result = reduce(state, { type: 'AUTO_ARRANGE' });

    expect(result.ok).toBe(true);
    if (result.ok) {
      // Slots should match arrangeHand output
      const flat = humanSlots.flat();
      const expected = arrangeHand(flat, state.wildRank);

      expect(result.state.humanSlots).toEqual(expected.slots);
      expect(result.state.drawnCard).toBeNull();

      // Other state unchanged
      expect(result.state.phase).toBe(state.phase);
      expect(result.state.turnCount).toBe(state.turnCount);
      expect(result.state.currentPlayer).toBe(state.currentPlayer);
    }
  });

  it('fixture 2: 13 cards in humanSlots, drawnCard = KC → slots rearranged, drawnCard unchanged', () => {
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

    const result = reduce(state, { type: 'AUTO_ARRANGE' });

    expect(result.ok).toBe(true);
    if (result.ok) {
      // Slots should match arrangeHand output
      const flat = humanSlots.flat();
      const expected = arrangeHand(flat, state.wildRank);

      expect(result.state.humanSlots).toEqual(expected.slots);

      // drawnCard should be unchanged
      expect(result.state.drawnCard).toBe(drawnCard);
      expect(result.state.drawnCard!.id).toBe(drawnCard.id);
    }
  });

  it('error case: game over → GAME_OVER', () => {
    const state = createInitialState(100);

    // Set result to simulate game over
    const gameOverState: typeof state = {
      ...state,
      result: {
        declarer: 'human',
        winner: 'human',
        humanScore: 0,
        aiScore: 50,
        declarationResult: { valid: true },
      },
    };

    const result = reduce(gameOverState, { type: 'AUTO_ARRANGE' });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('GAME_OVER');
    }
  });

  it('fixture 3: works in DRAW phase', () => {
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
      drawnCard: null,
      phase: 'DRAW',
      currentPlayer: 'human',
    });

    const result = reduce(state, { type: 'AUTO_ARRANGE' });

    expect(result.ok).toBe(true);
    if (result.ok) {
      const flat = humanSlots.flat();
      const expected = arrangeHand(flat, state.wildRank);

      expect(result.state.humanSlots).toEqual(expected.slots);
    }
  });
});
