import type { GameState, Player, Card } from '../engine/types';
import type { AiView } from './types';
import { compareCardIds } from '../engine/utils';

/**
 * Builds the AI's view of the game state.
 * Enforces the information barrier: no opponent hand, no stock order.
 * 
 * @param state - Full game state
 * @param side - Which seat to build the view for ('ai' or 'human')
 * @returns AiView with only observable information
 */
export function buildAiView(state: GameState, side: Player): AiView {
  // Determine hand (always 13 cards, never includes drawnCard)
  let hand: Card[];

  if (side === 'ai') {
    // AI seat: use aiHand (13 cards)
    hand = [...state.aiHand];
  } else {
    // Human seat: flatten slots (13 cards)
    hand = state.humanSlots.flat();
  }

  // Sort hand by compareCardIds for determinism
  hand.sort(compareCardIds);

  // Determine opponent histories
  let opponentDiscardedHistory: readonly Card[];
  let opponentPickedFromDiscardHistory: readonly Card[];

  if (side === 'ai') {
    // Opponent is human
    opponentDiscardedHistory = state.humanDiscardedHistory;
    opponentPickedFromDiscardHistory = state.humanPickedFromDiscardHistory;
  } else {
    // Opponent is AI
    opponentDiscardedHistory = state.aiDiscardedHistory;
    opponentPickedFromDiscardHistory = state.aiPickedFromDiscardHistory;
  }

  // Include drawnCard only if it belongs to this seat
  // drawnCard belongs to currentPlayer in DISCARD phase
  const ownDrawnCard = state.phase === 'DISCARD' && state.currentPlayer === side
    ? state.drawnCard
    : null;

  return {
    hand,
    discardPile: state.discardPile,
    opponentDiscardedHistory,
    opponentPickedFromDiscardHistory,
    wildRank: state.wildRank,
    turnCount: state.turnCount,
    stockCount: state.stock.length,
    drawnCard: ownDrawnCard,
  };
}
