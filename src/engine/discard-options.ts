import type { Card, DiscardOption } from './types';
import { isNearSameSuit, isSameRankOtherSuit } from './proximity';
import { compareCardIds } from './utils';
import { bestPartition } from './partition';
import { getPoints } from './card-helpers';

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

/**
 * Compute all discard options for a 14-card hand, sorted by preference.
 * Each option contains the card to discard, the resulting 13-card rest,
 * the best partition of that rest, deadwood, points, and neighbor count.
 * 
 * Sorting order (total order):
 * 1. deadwood ascending (lower is better)
 * 2. points descending (higher is better, removes more deadwood)
 * 3. neighbourCount ascending (lower is better, isolated cards preferred)
 * 4. card.id ascending (deterministic tie-breaker)
 * 
 * @param cards14 - Exactly 14 cards
 * @param wildRank - The wild rank (1-13)
 * @returns Array of 14 DiscardOption objects, sorted by preference
 * @throws Error if cards14.length !== 14
 */
export function discardOptions(cards14: readonly Card[], wildRank: number): DiscardOption[] {
  if (cards14.length !== 14) {
    throw new Error('discardOptions requires exactly 14 cards');
  }

  // Sort cards for deterministic order
  const sorted = [...cards14].sort(compareCardIds);

  // Build options for each possible discard
  const options: DiscardOption[] = [];

  for (const card of sorted) {
    const rest = sorted.filter(d => d.id !== card.id);
    const partition = bestPartition(rest, wildRank);
    const deadwood = partition.deadwood;
    const points = getPoints(card, wildRank);
    const count = neighbourCount(card, cards14, wildRank);

    options.push({
      card,
      rest,
      partition,
      deadwood,
      points,
      neighbourCount: count,
    });
  }

  // Sort by the total order
  options.sort(compareOptions);

  return options;
}

/**
 * Compare two discard options using the total order.
 */
function compareOptions(a: DiscardOption, b: DiscardOption): number {
  if (a.deadwood !== b.deadwood) return a.deadwood - b.deadwood;
  if (a.points !== b.points) return b.points - a.points; // higher points first
  if (a.neighbourCount !== b.neighbourCount) return a.neighbourCount - b.neighbourCount;
  return a.card.id < b.card.id ? -1 : 1; // ids are unique
}
