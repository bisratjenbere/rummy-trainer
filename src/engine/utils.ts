import type { Card } from './types';

/**
 * Plain comparator for card IDs: returns -1 if a < b, 1 if a > b, 0 if equal.
 * "Lower id" means earlier in this lexicographic ordering.
 */
export function compareCardIds(a: Card, b: Card): number {
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

/**
 * Generates all k-combinations from an array of items.
 * Returns an array of arrays, each containing k items.
 */
export function combinations<T>(items: readonly T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (k > items.length) return [];
  
  const result: T[][] = [];
  
  function helper(start: number, combo: T[]): void {
    if (combo.length === k) {
      result.push([...combo]);
      return;
    }
    
    for (let i = start; i < items.length; i++) {
      const item = items[i];
      if (item !== undefined) {
        combo.push(item);
        helper(i + 1, combo);
        combo.pop();
      }
    }
  }
  
  helper(0, []);
  return result;
}

/**
 * Calculates the total points of an array of cards.
 */
/**
 * Sums the points of cards based on the wildRank argument.
 * Wild jokers (rank === wildRank) have 0 points.
 * Printed jokers have 0 points.
 * Others: A,K,Q,J,10 = 10; 2-9 = face value.
 */
export function sumPoints(cards: readonly Card[], wildRank: number): number {
  return cards.reduce((sum, card) => {
    if (card.isPrintedJoker) return sum;
    if (card.rank === wildRank) return sum;
    const points = card.rank === 1 || card.rank >= 10 ? 10 : card.rank;
    return sum + points;
  }, 0);
}

/**
 * Computes a bitmask for a subset of cards within a larger array.
 * Each bit position corresponds to the card's index in allCards.
 * Returns a 32-bit integer (JavaScript bitwise operations use 32-bit signed integers).
 */
export function computeMask(subset: readonly Card[], allCards: readonly Card[]): number {
  let mask = 0;
  const idToIndex = new Map<string, number>();
  
  for (let i = 0; i < allCards.length; i++) {
    const card = allCards[i];
    if (card) {
      idToIndex.set(card.id, i);
    }
  }
  
  for (const card of subset) {
    const index = idToIndex.get(card.id);
    if (index !== undefined) {
      mask |= (1 << index);
    }
  }
  
  return mask;
}

/**
 * Calculates the total points of cards represented by a bitmask.
 */
/**
 * Sums the points of cards in a bitmask based on the wildRank argument.
 * Wild jokers (rank === wildRank) have 0 points.
 */
export function sumPointsInMask(
  cards: readonly Card[],
  mask: number,
  wildRank: number
): number {
  let total = 0;
  for (let i = 0; i < cards.length; i++) {
    if ((mask & (1 << i)) !== 0) {
      const card = cards[i];
      if (card) {
        if (card.isPrintedJoker) continue;
        if (card.rank === wildRank) continue;
        const points = card.rank === 1 || card.rank >= 10 ? 10 : card.rank;
        total += points;
      }
    }
  }
  return total;
}
