import type { Card } from './types';

/**
 * Checks if two cards are near each other: same suit and rank distance <= maxDistance.
 * Handles Ace as 1 or 14 (chooses the smaller distance).
 * Distance 0 (identical rank) is allowed.
 * Returns false if either card is a joker.
 * 
 * @param a - First card
 * @param b - Second card
 * @param maxDistance - Maximum allowed rank distance
 * @returns true if cards are near (same suit, close ranks)
 */
export function isNearSameSuit(a: Card, b: Card, maxDistance: number): boolean {
  // Jokers are never near anything
  if (a.suit === 'joker' || b.suit === 'joker') {
    return false;
  }
  
  // Different suits
  if (a.suit !== b.suit) {
    return false;
  }
  
  // Calculate rank distance, treating Ace as 1 or 14
  const rank1 = a.rank;
  const rank2 = b.rank;
  
  // Direct distance
  const directDistance = Math.abs(rank1 - rank2);
  
  // Try Ace as 14
  let aceHighDistance = Infinity;
  if (rank1 === 1) {
    aceHighDistance = Math.abs(14 - rank2);
  } else if (rank2 === 1) {
    aceHighDistance = Math.abs(rank1 - 14);
  }
  
  const minDistance = Math.min(directDistance, aceHighDistance);
  
  return minDistance <= maxDistance;
}

/**
 * Checks if two cards have the same rank but different suits.
 * Returns false if either card is a joker.
 * 
 * @param a - First card
 * @param b - Second card
 * @returns true if same rank, different suits
 */
export function isSameRankOtherSuit(a: Card, b: Card): boolean {
  // Jokers don't match
  if (a.suit === 'joker' || b.suit === 'joker') {
    return false;
  }
  
  return a.rank === b.rank && a.suit !== b.suit;
}
