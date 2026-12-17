import type { GameState, Card } from "../../types";
import { createDecks, applyWildRank } from "../../cards";

/**
 * Helper to create a GameState from literal values for testing.
 * Useful for directed tests that need specific state configurations.
 */
export function makeState(overrides: Partial<GameState>): GameState {
  const baseState: GameState = {
    seed: 1,
    wildRank: 8,
    reshuffleCount: 0,
    phase: "DRAW",
    currentPlayer: "human",
    turnCount: 1,
    stock: [],
    discardPile: [],
    humanSlots: [[], [], [], []],
    aiHand: [],
    drawnCard: null,
    humanDiscardedHistory: [],
    humanPickedFromDiscardHistory: [],
    aiDiscardedHistory: [],
    aiPickedFromDiscardHistory: [],
    aiState: {
      tellLog: [],
    },
    result: null,
  };

  return {
    ...baseState,
    ...overrides,
  };
}

/**
 * Creates a minimal valid card for testing.
 */
export function makeCard(id: string, rank: number, suit: string = "hearts"): Card {
  type Suit = "hearts" | "diamonds" | "clubs" | "spades" | "joker";
  return {
    id,
    deck: 1,
    suit: suit as Suit,
    rank,
    points: rank === 1 || rank >= 10 ? 10 : rank,
    isPrintedJoker: false,
    isWildJoker: false,
  };
}

/**
 * Creates a full deck and applies wildRank for testing with real cards.
 */
export function makeCardsWithWildRank(wildRank: number): readonly Card[] {
  const decks = createDecks();
  return applyWildRank(decks, wildRank);
}
