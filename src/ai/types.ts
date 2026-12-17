import type { Card } from '../engine/types';

/**
 * AI's view of the game state.
 * Information barrier: no opponent hand, no opponent drawnCard, no stock order.
 */
export interface AiView {
  readonly hand: readonly Card[]; // sorted by compareCardIds
  readonly discardPile: readonly Card[];
  readonly opponentDiscardedHistory: readonly Card[];
  readonly opponentPickedFromDiscardHistory: readonly Card[];
  readonly wildRank: number;
  readonly turnCount: number;
  readonly stockCount: number;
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
