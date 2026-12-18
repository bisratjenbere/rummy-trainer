import type { Card } from '../engine/types';

/**
 * AI's view of the game state.
 * Information barrier: no opponent hand, no opponent drawnCard, no stock order.
 * 
 * Semantics:
 * - hand: The 13 held cards (from aiHand or humanSlots.flat())
 * - drawnCard: The card just drawn (null in DRAW phase, the 14th card in DISCARD phase)
 * - Candidates for discard: hand + drawnCard (14 cards total in DISCARD phase)
 * - drawnCard is NEVER included in the hand array
 * - drawnCard is the deciding seat's OWN card; opponent's drawnCard is never exposed
 */
export interface AiView {
  readonly hand: readonly Card[]; // sorted by compareCardIds, always 13 cards
  readonly discardPile: readonly Card[];
  readonly opponentDiscardedHistory: readonly Card[];
  readonly opponentPickedFromDiscardHistory: readonly Card[];
  readonly wildRank: number;
  readonly turnCount: number;
  readonly stockCount: number;
  readonly drawnCard: Card | null; // The 14th card, separate from hand
}

/**
 * Reason codes for draw decisions.
 */
export type DrawReason =
  | 'WINS_NOW'
  | 'COMPLETES_PURE'
  | 'DEADWOOD_REDUCTION'
  | 'DRAW_DECK';

/**
 * Reason codes for discard decisions.
 */
export type DiscardReason =
  | 'MIN_DEADWOOD'
  | 'ISOLATED_HIGH_DUMP'
  | 'FEED_AVOIDED'
  | 'SAFE_DUMP'
  | 'DECLARE'
  | 'MISTAKE';

/**
 * Draw decision: source and reason.
 */
export interface DrawDecision {
  readonly source: 'STOCK' | 'DISCARD';
  readonly reason: DrawReason;
}

/**
 * Discard decision: action, cardId, and reason.
 */
export interface DiscardDecision {
  readonly action: 'DISCARD' | 'DECLARE';
  readonly cardId: string;
  readonly reason: DiscardReason;
}

/**
 * AI difficulty profile.
 */
export interface AiProfile {
  readonly name: string;
  readonly pickThreshold: number; // deadwood improvement threshold to pick from discard
  readonly feedPenalty: number; // penalty for cards that might help opponent
  readonly safeBonus: number; // bonus for cards opponent already has
  readonly mistakeRate: number; // 0-1, probability of making a suboptimal choice
}
