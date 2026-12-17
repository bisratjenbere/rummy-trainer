import type { Card } from './types';
import { isNearSameSuit, isSameRankOtherSuit } from './proximity';

/**
 * Count the number of neighboring cards for a given card in a hand.
 * A neighbor is a card that is either:
 * - Same suit and rank distance <= 2 (using isNearSameSuit)
 * - Same rank, different suit (using isSameRankOtherSuit)
 * 
 * Wild-rank cards and printed jokers are not counted as neighbors.
 * Does not count the card itself if it appears in the hand.
 * 
 * @param card - The card to analyze
 * @param hand - The hand to search for neighbors
 * @param wildRank - The wild rank
 * @returns Number of neighboring cards
 */
export function neighbourCount(card: Card, hand: readonly Card[], wildRank: number): number {
  // Wild jokers and printed jokers have no neighbors
  if (card.isPrintedJoker || card.rank === wildRank) {
    return 0;
  }

  let count = 0;

  for (const d of hand) {
    // Skip the card itself
    if (d.id === card.id) {
      continue;
    }

    // Skip wild jokers and printed jokers as potential neighbors
    if (d.isPrintedJoker || d.rank === wildRank) {
      continue;
    }

    // Check if d is a neighbor of card
    if (isNearSameSuit(card, d, 2) || isSameRankOtherSuit(card, d)) {
      count++;
    }
  }

  return count;
}

/**
 * Check if a card is isolated (has no neighbors and is not a joker).
 * Jokers (printed jokers and wild-rank cards) are never considered isolated.
 * 
 * @param card - The card to check
 * @param hand - The hand to search for neighbors
 * @param wildRank - The wild rank
 * @returns true if the card is isolated (non-joker with no neighbors)
 */
export function isolated(card: Card, hand: readonly Card[], wildRank: number): boolean {
  // Jokers are never isolated
  if (card.isPrintedJoker || card.rank === wildRank) {
    return false;
  }

  return neighbourCount(card, hand, wildRank) === 0;
}
