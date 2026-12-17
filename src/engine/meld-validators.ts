import type { Card } from './types';
import { MIN_NATURAL_CARDS } from './constants';

let parseCounter = 0;

/**
 * Returns true if a card is a wild joker based on the wildRank argument.
 * A card is a wild joker if it's not a printed joker and its rank equals wildRank.
 */
function _isWild(card: Card, wildRank: number): boolean {
  return !card.isPrintedJoker && card.rank === wildRank;
}

/**
 * Returns the effective points of a card based on the wildRank argument.
 * Wild jokers have 0 points, others have their base points.
 */
function _getPoints(card: Card, wildRank: number): number {
  if (card.isPrintedJoker) return 0;
  if (card.rank === wildRank) return 0;
  return card.rank === 1 || card.rank >= 10 ? 10 : card.rank;
}

/**
 * Parses a card shorthand notation (e.g., "5H", "KD", "JK") into a Card object.
 * Used for test fixtures. Each call generates a unique card id.
 * 
 * Format: {rank}{suit}
 * - Rank: A, 2-10, J, Q, K, or JK for joker
 * - Suit: H (hearts), D (diamonds), C (clubs), S (spades)
 * 
 * @param str - Card shorthand string
 * @returns Card object
 */
export function parseCardShorthand(str: string): Card {
  parseCounter++;
  
  if (str === 'JK') {
    return {
      id: `test_joker_${parseCounter}`,
      deck: 1,
      suit: 'joker',
      rank: 0,
      points: 0,
      isPrintedJoker: true,
      isWildJoker: false,
    };
  }
  
  const rankMap: Record<string, number> = {
    'A': 1, 'J': 11, 'Q': 12, 'K': 13
  };
  
  let rank: number;
  let suitChar: string;
  
  if (str.startsWith('10')) {
    rank = 10;
    suitChar = str[2] ?? '';
  } else {
    const rankChar = str[0] ?? '';
    rank = rankMap[rankChar] ?? parseInt(rankChar, 10);
    suitChar = str[1] ?? '';
  }
  
  const suitMap: Record<string, 'hearts' | 'diamonds' | 'clubs' | 'spades'> = {
    'H': 'hearts',
    'D': 'diamonds',
    'C': 'clubs',
    'S': 'spades',
  };
  
  const suit = suitMap[suitChar];
  if (!suit) {
    throw new Error(`Invalid suit: ${suitChar}`);
  }
  
  const points = rank === 1 || rank >= 10 ? 10 : rank;
  
  return {
    id: `test_${suit}_${rank}_${parseCounter}`,
    deck: 1,
    suit,
    rank,
    points,
    isPrintedJoker: false,
    isWildJoker: false,
  };
}

/**
 * Checks if a group of cards forms a pure sequence.
 * A pure sequence has all natural cards (no substitution), same suit, 
 * and strictly consecutive ranks (Ace as 1 or 14).
 * Wild-rank cards are allowed only in their natural position.
 * 
 * @param cards - Array of cards to validate
 * @param wildRank - Current wild rank (1-13)
 * @returns true if the group is a pure sequence
 */
export function isPureSequence(cards: readonly Card[], wildRank: number): boolean {
  // Check size
  if (cards.length < 3 || cards.length > 4) {
    return false;
  }
  
  // Check no printed jokers
  if (cards.some((c) => c.isPrintedJoker)) {
    return false;
  }
  
  // Check all same suit
  const firstSuit = cards[0]?.suit;
  if (!firstSuit || firstSuit === 'joker') {
    return false;
  }
  if (!cards.every((c) => c.suit === firstSuit)) {
    return false;
  }
  
  // Check no duplicate card ids
  const ids = new Set(cards.map((c) => c.id));
  if (ids.size !== cards.length) {
    return false;
  }
  
  // Try all natural assignments of wild-rank cards
  const wildIndices: number[] = [];
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (card && card.rank === wildRank) {
      wildIndices.push(i);
    }
  }
  
  const numWilds = wildIndices.length;
  const numAssignments = 1 << numWilds; // 2^numWilds
  
  for (let mask = 0; mask < numAssignments; mask++) {
    // For this assignment, all wilds must be natural (mask bit = 0)
    if (mask !== 0) {
      continue; // Skip assignments where any wild is a joker
    }
    
    // All cards play naturally
    const ranks = cards.map((c) => c.rank);
    
    // Try Ace as 1
    const sorted1 = [...ranks].sort((a, b) => a - b);
    if (isConsecutive(sorted1)) {
      return true;
    }
    
    // Try Ace as 14
    const ranksWithAceHigh = ranks.map((r) => r === 1 ? 14 : r);
    const sorted14 = [...ranksWithAceHigh].sort((a, b) => a - b);
    if (isConsecutive(sorted14)) {
      return true;
    }
  }
  
  return false;
}

/**
 * Checks if a group of cards forms an impure sequence.
 * At least one joker substitutes. Non-joker cards share one suit, 
 * have distinct ranks, and fit within the group size span.
 * 
 * Note: "Always try the natural reading first" (rule 2.1) means we reject
 * impure sequence if all wild-rank cards playing naturally form a valid set.
 * 
 * @param cards - Array of cards to validate
 * @param wildRank - Current wild rank (1-13)
 * @returns true if the group is an impure sequence
 */
export function isImpureSequence(cards: readonly Card[], wildRank: number): boolean {
  // Check size
  if (cards.length < 3 || cards.length > 4) {
    return false;
  }
  
  // If it's a pure sequence, it's not impure (mutually exclusive)
  if (isPureSequence(cards, wildRank)) {
    return false;
  }
  
  // Rule 2.1: "Always try the natural reading first"
  // If all wild-rank cards playing naturally form a valid set, prefer that
  const allWildRank = cards.every((c) => c.rank === wildRank || c.isPrintedJoker);
  if (allWildRank && !cards.some((c) => c.isPrintedJoker)) {
    // All cards are wild-rank (no printed jokers)
    // Check if they form a valid set when all play naturally
    const ranks = new Set(cards.map((c) => c.rank));
    if (ranks.size === 1) {
      // Same rank - check distinct suits
      const suits = cards.map((c) => c.suit);
      const uniqueSuits = new Set(suits);
      if (uniqueSuits.size === suits.length) {
        // Forms a valid set naturally, so not an impure sequence
        return false;
      }
    }
  }
  
  // Check no duplicate card ids
  const ids = new Set(cards.map((c) => c.id));
  if (ids.size !== cards.length) {
    return false;
  }
  
  // Try all natural/joker assignments of wild-rank cards
  const wildIndices: number[] = [];
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (card && card.rank === wildRank && !card.isPrintedJoker) {
      wildIndices.push(i);
    }
  }
  
  const numWilds = wildIndices.length;
  const numAssignments = 1 << numWilds; // 2^numWilds
  
  for (let mask = 0; mask < numAssignments; mask++) {
    // Create assignment: bit = 1 means joker, bit = 0 means natural
    const jokerIndices = new Set<number>();
    
    // Add printed jokers
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      if (card && card.isPrintedJoker) {
        jokerIndices.add(i);
      }
    }
    
    // Add wild-rank cards acting as jokers
    for (let i = 0; i < numWilds; i++) {
      const bit = (mask >> i) & 1;
      if (bit === 1) {
        const idx = wildIndices[i];
        if (idx !== undefined) {
          jokerIndices.add(idx);
        }
      }
    }
    
    // Check at least one joker (impure requirement)
    if (jokerIndices.size === 0) {
      continue;
    }
    
    // Check at least MIN_NATURAL_CARDS natural cards
    const naturalCount = cards.length - jokerIndices.size;
    if (naturalCount < MIN_NATURAL_CARDS) {
      continue;
    }
    
    // Get natural cards
    const naturalCards = cards.filter((_, i) => !jokerIndices.has(i));
    
    // Check natural cards share suit
    const suits = new Set(naturalCards.map((c) => c.suit));
    if (suits.size !== 1 || suits.has('joker')) {
      continue;
    }
    
    // Check natural cards have distinct ranks
    const naturalRanks = naturalCards.map((c) => c.rank);
    const uniqueRanks = new Set(naturalRanks);
    if (uniqueRanks.size !== naturalRanks.length) {
      continue;
    }
    
    // Check span fits (try Ace as 1, then 14)
    const isValid = checkSequenceSpan(naturalRanks, cards.length, jokerIndices.size);
    if (isValid) {
      return true;
    }
  }
  
  return false;
}

/**
 * Checks if a group of cards forms a set.
 * All non-joker cards have the same rank and distinct suits.
 * 
 * @param cards - Array of cards to validate
 * @param wildRank - Current wild rank (1-13)
 * @returns true if the group is a set
 */
export function isSet(cards: readonly Card[], wildRank: number): boolean {
  // Check size
  if (cards.length < 3 || cards.length > 4) {
    return false;
  }
  
  // Check no duplicate card ids
  const ids = new Set(cards.map((c) => c.id));
  if (ids.size !== cards.length) {
    return false;
  }
  
  // Try all natural/joker assignments of wild-rank cards
  const wildIndices: number[] = [];
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (card && card.rank === wildRank && !card.isPrintedJoker) {
      wildIndices.push(i);
    }
  }
  
  const numWilds = wildIndices.length;
  const numAssignments = 1 << numWilds; // 2^numWilds
  
  for (let mask = 0; mask < numAssignments; mask++) {
    // Create assignment: bit = 1 means joker, bit = 0 means natural
    const jokerIndices = new Set<number>();
    
    // Add printed jokers
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      if (card && card.isPrintedJoker) {
        jokerIndices.add(i);
      }
    }
    
    // Add wild-rank cards acting as jokers
    for (let i = 0; i < numWilds; i++) {
      const bit = (mask >> i) & 1;
      if (bit === 1) {
        const idx = wildIndices[i];
        if (idx !== undefined) {
          jokerIndices.add(idx);
        }
      }
    }
    
    // Check at least MIN_NATURAL_CARDS natural cards
    const naturalCount = cards.length - jokerIndices.size;
    if (naturalCount < MIN_NATURAL_CARDS) {
      continue;
    }
    
    // Get natural cards
    const naturalCards = cards.filter((_, i) => !jokerIndices.has(i));
    
    // Check natural cards share rank
    const ranks = new Set(naturalCards.map((c) => c.rank));
    if (ranks.size !== 1) {
      continue;
    }
    
    // Check natural cards have distinct suits
    const suits = naturalCards.map((c) => c.suit);
    const uniqueSuits = new Set(suits);
    if (uniqueSuits.size !== suits.length) {
      continue;
    }
    
    return true;
  }
  
  return false;
}

/**
 * Checks if ranks are strictly consecutive.
 */
function isConsecutive(sortedRanks: readonly number[]): boolean {
  for (let i = 1; i < sortedRanks.length; i++) {
    const prev = sortedRanks[i - 1];
    const curr = sortedRanks[i];
    if (prev === undefined || curr === undefined || curr !== prev + 1) {
      return false;
    }
  }
  return true;
}

/**
 * Checks if natural ranks can form a valid sequence span with jokers.
 * Tries Ace as 1, then as 14.
 */
function checkSequenceSpan(
  naturalRanks: readonly number[],
  groupSize: number,
  jokerCount: number
): boolean {
  if (naturalRanks.length === 0) {
    return false;
  }
  
  // Try Ace as 1
  const isValid1 = checkSpanHelper(naturalRanks, groupSize, jokerCount, false);
  if (isValid1) {
    return true;
  }
  
  // Try Ace as 14
  if (naturalRanks.some((r) => r === 1)) {
    const ranksWithAceHigh = naturalRanks.map((r) => r === 1 ? 14 : r);
    const isValid14 = checkSpanHelper(ranksWithAceHigh, groupSize, jokerCount, true);
    if (isValid14) {
      return true;
    }
  }
  
  return false;
}

function checkSpanHelper(
  ranks: readonly number[],
  groupSize: number,
  jokerCount: number,
  aceHigh: boolean
): boolean {
  const sorted = [...ranks].sort((a, b) => a - b);
  const minRank = sorted[0];
  const maxRank = sorted[sorted.length - 1];
  
  if (minRank === undefined || maxRank === undefined) {
    return false;
  }
  
  const span = maxRank - minRank + 1;
  
  // Check span fits within group size
  if (span > groupSize) {
    return false;
  }
  
  // Check no wrap-around needed
  // With Ace high (14), valid range is 2-14
  // With Ace low (1), valid range is 1-13
  if (aceHigh) {
    if (minRank < 2 || maxRank > 14) {
      return false;
    }
    // Check for wrap: if we have both low and high ranks
    if (sorted.some((r) => r === 14) && sorted.some((r) => r <= 3)) {
      // This would be like Q-K-A-2, which needs wrap
      return false;
    }
  } else {
    if (minRank < 1 || maxRank > 13) {
      return false;
    }
    // Check for wrap: if we have King and low ranks
    if (sorted.some((r) => r === 13) && sorted.some((r) => r <= 2)) {
      // This would be like K-A-2, which needs wrap
      return false;
    }
  }
  
  // Check that jokers can fill the gaps
  const neededCards = span - sorted.length;
  if (neededCards > jokerCount) {
    return false;
  }
  
  return true;
}
