import type { Card } from './types';

/**
 * Get the points value of a card given the wildRank.
 * - Printed jokers: 0
 * - Wild-rank cards: 0
 * - A, 10, J, Q, K: 10
 * - 2-9: face value
 */
export function getPoints(card: Card, wildRank: number): number {
  if (card.isPrintedJoker) return 0;
  if (card.rank === wildRank) return 0;
  if (card.rank === 1 || card.rank >= 10) return 10;
  return card.rank;
}

/**
 * Check if a card is a wild joker (rank equals wildRank, not a printed joker).
 */
export function isWild(card: Card, wildRank: number): boolean {
  return card.rank === wildRank && !card.isPrintedJoker;
}
