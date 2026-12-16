import type { Card, MeldClassification } from './types';
import { isPureSequence, isImpureSequence, isSet } from './meld-validators';

/**
 * Classifies a group of cards as a meld type with player-favoured precedence.
 * Precedence: PURE_SEQUENCE > IMPURE_SEQUENCE > SET > INVALID
 * 
 * Returns the meld kind along with counts of natural cards and jokers.
 * 
 * @param cards - Array of cards to classify
 * @param wildRank - Current wild rank (1-13)
 * @returns MeldClassification with kind, naturalCount, and jokerCount
 */
export function classifyMeld(cards: readonly Card[], wildRank: number): MeldClassification {
  // Try pure sequence first (highest precedence)
  if (isPureSequence(cards, wildRank)) {
    return {
      kind: 'PURE_SEQUENCE',
      naturalCount: cards.length,
      jokerCount: 0,
    };
  }
  
  // Try impure sequence
  if (isImpureSequence(cards, wildRank)) {
    const { naturalCount, jokerCount } = countNaturalAndJokers(cards, wildRank, 'IMPURE_SEQUENCE');
    return {
      kind: 'IMPURE_SEQUENCE',
      naturalCount,
      jokerCount,
    };
  }
  
  // Try set
  if (isSet(cards, wildRank)) {
    const { naturalCount, jokerCount } = countNaturalAndJokers(cards, wildRank, 'SET');
    return {
      kind: 'SET',
      naturalCount,
      jokerCount,
    };
  }
  
  // Invalid
  const printedJokerCount = cards.filter((c) => c.isPrintedJoker).length;
  return {
    kind: 'INVALID',
    naturalCount: cards.length - printedJokerCount,
    jokerCount: printedJokerCount,
  };
}

/**
 * Counts natural cards and jokers for a valid meld.
 * Uses the same assignment logic as the validators to determine
 * which wild-rank cards play naturally vs. as jokers.
 */
function countNaturalAndJokers(
  cards: readonly Card[],
  wildRank: number,
  kind: 'IMPURE_SEQUENCE' | 'SET'
): { naturalCount: number; jokerCount: number } {
  // Count printed jokers (always jokers)
  const printedJokerCount = cards.filter((c) => c.isPrintedJoker).length;
  
  // Find wild-rank cards
  const wildRankCards = cards.filter((c) => c.rank === wildRank && !c.isPrintedJoker);
  
  if (wildRankCards.length === 0) {
    // No wild-rank cards, simple count
    return {
      naturalCount: cards.length - printedJokerCount,
      jokerCount: printedJokerCount,
    };
  }
  
  // For impure sequences and sets, we need to determine the best assignment
  // that makes the meld valid. We prefer assignments with more natural cards.
  const numWilds = wildRankCards.length;
  const numAssignments = 1 << numWilds; // 2^numWilds
  
  let bestNaturalCount = 0;
  let bestJokerCount = cards.length;
  
  for (let mask = 0; mask < numAssignments; mask++) {
    // For this assignment, count how many wilds play naturally (bit = 0)
    let wildsAsNatural = 0;
    for (let i = 0; i < numWilds; i++) {
      const bit = (mask >> i) & 1;
      if (bit === 0) {
        wildsAsNatural++;
      }
    }
    
    const wildsAsJoker = numWilds - wildsAsNatural;
    const totalJokers = printedJokerCount + wildsAsJoker;
    const totalNaturals = cards.length - totalJokers;
    
    // Check if this assignment would make the meld valid
    if (isValidAssignment(cards, wildRank, mask, kind)) {
      // Prefer more natural cards (fewer jokers)
      if (totalNaturals > bestNaturalCount) {
        bestNaturalCount = totalNaturals;
        bestJokerCount = totalJokers;
      }
    }
  }
  
  return {
    naturalCount: bestNaturalCount,
    jokerCount: bestJokerCount,
  };
}

/**
 * Checks if a specific assignment of wild-rank cards makes the meld valid.
 * This mirrors the logic in the validators but doesn't need full validation,
 * just enough to confirm the assignment is compatible.
 */
function isValidAssignment(
  cards: readonly Card[],
  wildRank: number,
  mask: number,
  kind: 'IMPURE_SEQUENCE' | 'SET'
): boolean {
  // Build joker indices for this assignment
  const jokerIndices = new Set<number>();
  
  // Add printed jokers
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (card && card.isPrintedJoker) {
      jokerIndices.add(i);
    }
  }
  
  // Add wild-rank cards based on mask
  const wildIndices: number[] = [];
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (card && card.rank === wildRank && !card.isPrintedJoker) {
      wildIndices.push(i);
    }
  }
  
  for (let i = 0; i < wildIndices.length; i++) {
    const bit = (mask >> i) & 1;
    if (bit === 1) {
      const idx = wildIndices[i];
      if (idx !== undefined) {
        jokerIndices.add(idx);
      }
    }
  }
  
  const naturalCards = cards.filter((_, i) => !jokerIndices.has(i));
  
  if (kind === 'SET') {
    // For sets: natural cards must share rank and have distinct suits
    const ranks = new Set(naturalCards.map((c) => c.rank));
    if (ranks.size !== 1) {
      return false;
    }
    
    const suits = naturalCards.map((c) => c.suit);
    const uniqueSuits = new Set(suits);
    if (uniqueSuits.size !== suits.length) {
      return false;
    }
    
    return true;
  } else {
    // For impure sequences: natural cards must share suit and have distinct ranks
    const suits = new Set(naturalCards.map((c) => c.suit));
    if (suits.size !== 1 || suits.has('joker')) {
      return false;
    }
    
    const naturalRanks = naturalCards.map((c) => c.rank);
    const uniqueRanks = new Set(naturalRanks);
    if (uniqueRanks.size !== naturalRanks.length) {
      return false;
    }
    
    // Check span (simplified check, full validation is in the validators)
    if (naturalRanks.length === 0) {
      return false;
    }
    
    const sorted = [...naturalRanks].sort((a, b) => a - b);
    const minRank = sorted[0];
    const maxRank = sorted[sorted.length - 1];
    
    if (minRank === undefined || maxRank === undefined) {
      return false;
    }
    
    const span = maxRank - minRank + 1;
    if (span > cards.length) {
      return false;
    }
    
    return true;
  }
}
