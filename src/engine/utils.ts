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
export function sumPoints(cards: readonly Card[]): number {
  return cards.reduce((sum, card) => sum + card.points, 0);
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
export function sumPointsInMask(cards: readonly Card[], mask: number): number {
  let total = 0;
  for (let i = 0; i < cards.length; i++) {
    if ((mask & (1 << i)) !== 0) {
      const card = cards[i];
      if (card) {
        total += card.points;
      }
    }
  }
  return total;
}
