import type { AiView } from '../types';
import type { Card } from '../../engine/types';

/**
 * Create an AiView for testing with sensible defaults.
 * 
 * @param overrides - Partial AiView to override defaults
 * @returns Complete AiView
 */
export function makeAiView(overrides: Partial<AiView> = {}): AiView {
  const defaults: AiView = {
    hand: [],
    discardPile: [],
    opponentDiscardedHistory: [],
    opponentPickedFromDiscardHistory: [],
    wildRank: 8,
    turnCount: 1,
    stockCount: 50,
    drawnCard: null,
  };

  return {
    ...defaults,
    ...overrides,
  };
}

/**
 * Create a mock card for testing.
 */
export function makeCard(overrides: Partial<Card> = {}): Card {
  const defaults: Card = {
    id: 'deck1_hearts_5',
    deck: 1,
    suit: 'hearts',
    rank: 5,
    points: 5,
    isPrintedJoker: false,
    isWildJoker: false,
  };

  return {
    ...defaults,
    ...overrides,
  };
}
