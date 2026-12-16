import type { Card, Partition, MeldKind } from './types';
import { classifyMeld } from './classify';
import { compareCardIds, sumPoints, computeMask } from './utils';
import { MAX_HAND_SCORE } from './constants';

interface Meld {
  readonly cards: readonly Card[];
  readonly mask: number;
  readonly kind: MeldKind;
  readonly lowestBit: number;
}

interface SearchResult {
  readonly deadwood: number;
  readonly meldMasks: readonly number[];
}

/**
 * Finds the optimal partition of cards into melds, minimizing deadwood.
 * Returns melds, deadwood cards, and total deadwood points.
 * 
 * @param cards - Array of cards to partition (13 or fewer)
 * @param wildRank - Current wild rank (1-13)
 * @returns Partition with melds, deadwood cards, and deadwood value
 */
export function bestPartition(cards: readonly Card[], wildRank: number): Partition {
  // Sort cards by id first
  const sortedCards = [...cards].sort(compareCardIds);
  
  if (sortedCards.length === 0) {
    return {
      melds: [],
      deadwoodCards: [],
      deadwood: 0,
    };
  }
  
  // Enumerate all valid 3- and 4-card melds
  const melds: Meld[] = [];
  
  // Try all 3-card combinations
  for (let i = 0; i < sortedCards.length - 2; i++) {
    for (let j = i + 1; j < sortedCards.length - 1; j++) {
      for (let k = j + 1; k < sortedCards.length; k++) {
        const card1 = sortedCards[i];
        const card2 = sortedCards[j];
        const card3 = sortedCards[k];
        
        if (card1 && card2 && card3) {
          const group = [card1, card2, card3];
          const classification = classifyMeld(group, wildRank);
          
          if (classification.kind !== 'INVALID') {
            const mask = computeMask(group, sortedCards);
            const lowestBit = i; // Lowest index in the meld
            
            melds.push({
              cards: group,
              mask,
              kind: classification.kind,
              lowestBit,
            });
          }
        }
      }
    }
  }
  
  // Try all 4-card combinations
  for (let i = 0; i < sortedCards.length - 3; i++) {
    for (let j = i + 1; j < sortedCards.length - 2; j++) {
      for (let k = j + 1; k < sortedCards.length - 1; k++) {
        for (let l = k + 1; l < sortedCards.length; l++) {
          const card1 = sortedCards[i];
          const card2 = sortedCards[j];
          const card3 = sortedCards[k];
          const card4 = sortedCards[l];
          
          if (card1 && card2 && card3 && card4) {
            const group = [card1, card2, card3, card4];
            const classification = classifyMeld(group, wildRank);
            
            if (classification.kind !== 'INVALID') {
              const mask = computeMask(group, sortedCards);
              const lowestBit = i;
              
              melds.push({
                cards: group,
                mask,
                kind: classification.kind,
                lowestBit,
              });
            }
          }
        }
      }
    }
  }
  
  // Run recursive search
  const totalPoints = sumPoints(sortedCards);
  const memo = new Map<number, SearchResult>();
  
  const result = search(
    0,           // cardIndex
    0,           // usedMask
    false,       // hasPure
    0,           // sequenceCount
    false,       // hasSet
    sortedCards,
    melds,
    totalPoints,
    memo
  );
  
  // If no countable partition found, return all as deadwood
  if (result.deadwood === Infinity) {
    return {
      melds: [],
      deadwoodCards: sortedCards,
      deadwood: totalPoints,
    };
  }
  
  // Extract melds and deadwood from result
  const chosenMelds: (readonly Card[])[] = [];
  const usedCards = new Set<string>();
  
  for (const meldMask of result.meldMasks) {
    // Find the meld with this mask
    const meld = melds.find((m) => m.mask === meldMask);
    if (meld) {
      chosenMelds.push(meld.cards);
      for (const card of meld.cards) {
        usedCards.add(card.id);
      }
    }
  }
  
  const deadwoodCards = sortedCards.filter((c) => !usedCards.has(c.id));
  
  return {
    melds: chosenMelds,
    deadwoodCards,
    deadwood: result.deadwood,
  };
}

/**
 * Recursive search for best partition with memoization.
 */
function search(
  cardIndex: number,
  usedMask: number,
  hasPure: boolean,
  sequenceCount: number,
  hasSet: boolean,
  cards: readonly Card[],
  melds: readonly Meld[],
  totalPoints: number,
  memo: Map<number, SearchResult>
): SearchResult {
  // Base case: processed all cards
  if (cardIndex >= cards.length) {
    // Check countability
    const isCountable = hasPure && (sequenceCount >= 2 || (!hasSet && sequenceCount >= 1));
    
    if (!isCountable) {
      return { deadwood: Infinity, meldMasks: [] };
    }
    
    // Calculate deadwood
    let deadwoodPoints = 0;
    for (let i = 0; i < cards.length; i++) {
      if ((usedMask & (1 << i)) === 0) {
        const card = cards[i];
        if (card) {
          deadwoodPoints += card.points;
        }
      }
    }
    
    return { deadwood: deadwoodPoints, meldMasks: [] };
  }
  
  // Check memo
  const cappedSeqCount = Math.min(sequenceCount, 2);
  const memoKey = packMemoKey(cardIndex, usedMask, hasPure, cappedSeqCount, hasSet);
  const cached = memo.get(memoKey);
  if (cached) {
    return cached;
  }
  
  // Check if current card is already used
  if ((usedMask & (1 << cardIndex)) !== 0) {
    // Skip to next card
    return search(
      cardIndex + 1,
      usedMask,
      hasPure,
      sequenceCount,
      hasSet,
      cards,
      melds,
      totalPoints,
      memo
    );
  }
  
  // Option 1: Leave as deadwood
  const leaveResult = search(
    cardIndex + 1,
    usedMask,
    hasPure,
    sequenceCount,
    hasSet,
    cards,
    melds,
    totalPoints,
    memo
  );
  
  let bestResult = leaveResult;
  
  // Option 2: Take a meld containing this card as its lowest bit
  for (const meld of melds) {
    if (meld.lowestBit !== cardIndex) continue;
    if ((meld.mask & usedMask) !== 0) continue; // Overlaps with used cards
    
    const newUsedMask = usedMask | meld.mask;
    const newHasPure = hasPure || (meld.kind === 'PURE_SEQUENCE');
    const isSequence = meld.kind === 'PURE_SEQUENCE' || meld.kind === 'IMPURE_SEQUENCE';
    const newSequenceCount = isSequence ? sequenceCount + 1 : sequenceCount;
    const newHasSet = hasSet || (meld.kind === 'SET');
    
    const meldResult = search(
      cardIndex + 1,
      newUsedMask,
      newHasPure,
      newSequenceCount,
      newHasSet,
      cards,
      melds,
      totalPoints,
      memo
    );
    
    if (meldResult.deadwood < bestResult.deadwood) {
      bestResult = {
        deadwood: meldResult.deadwood,
        meldMasks: [meld.mask, ...meldResult.meldMasks],
      };
    } else if (meldResult.deadwood === bestResult.deadwood) {
      // Tie-breaking: prefer lexicographically smaller meld list
      const newList = [meld.mask, ...meldResult.meldMasks];
      if (isLexSmaller(newList, bestResult.meldMasks)) {
        bestResult = {
          deadwood: meldResult.deadwood,
          meldMasks: newList,
        };
      }
    }
  }
  
  memo.set(memoKey, bestResult);
  return bestResult;
}

/**
 * Packs memo key into a single integer.
 * Layout: cardIndex (5 bits) | usedMask (up to 14 bits) | hasPure (1 bit) | seqCount (2 bits) | hasSet (1 bit)
 */
function packMemoKey(
  cardIndex: number,
  usedMask: number,
  hasPure: boolean,
  sequenceCount: number,
  hasSet: boolean
): number {
  return (
    (cardIndex << 18) |
    (usedMask << 4) |
    ((hasPure ? 1 : 0) << 3) |
    (sequenceCount << 1) |
    (hasSet ? 1 : 0)
  );
}

/**
 * Checks if list a is lexicographically smaller than list b.
 */
function isLexSmaller(a: readonly number[], b: readonly number[]): boolean {
  const minLen = Math.min(a.length, b.length);
  for (let i = 0; i < minLen; i++) {
    const aVal = a[i] ?? 0;
    const bVal = b[i] ?? 0;
    if (aVal < bVal) return true;
    if (aVal > bVal) return false;
  }
  return a.length < b.length;
}

/**
 * Returns the deadwood value for a hand.
 */
export function deadwood(cards: readonly Card[], wildRank: number): number {
  return bestPartition(cards, wildRank).deadwood;
}

/**
 * Returns the hand score (capped at MAX_HAND_SCORE).
 */
export function handScore(cards: readonly Card[], wildRank: number): number {
  return Math.min(MAX_HAND_SCORE, deadwood(cards, wildRank));
}

/**
 * Finds the best card to discard from a 14-card hand.
 * Returns the card to discard, resulting deadwood, partition, and remaining cards.
 */
export function bestDiscard(
  cards: readonly Card[],
  wildRank: number
): {
  card: Card;
  deadwood: number;
  partition: Partition;
  rest: readonly Card[];
} {
  // Sort cards by id first
  const sortedCards = [...cards].sort(compareCardIds);
  
  if (sortedCards.length !== 14) {
    throw new Error(`bestDiscard requires exactly 14 cards, got ${sortedCards.length}`);
  }
  
  // For each candidate card to discard, calculate resulting deadwood
  let bestCard = sortedCards[0]!;
  let bestDw = Infinity;
  let bestPartitionResult: Partition | null = null;
  
  for (let i = 0; i < sortedCards.length; i++) {
    const candidate = sortedCards[i];
    if (!candidate) continue;
    
    // Remove candidate and partition the remaining 13
    const remaining = sortedCards.filter((_, idx) => idx !== i);
    const partition = bestPartition(remaining, wildRank);
    
    if (partition.deadwood < bestDw) {
      bestCard = candidate;
      bestDw = partition.deadwood;
      bestPartitionResult = partition;
    } else if (partition.deadwood === bestDw) {
      // Tie-break: prefer higher points, then lower card id
      if (candidate.points > bestCard.points) {
        bestCard = candidate;
        bestDw = partition.deadwood;
        bestPartitionResult = partition;
      } else if (candidate.points === bestCard.points && compareCardIds(candidate, bestCard) < 0) {
        bestCard = candidate;
        bestDw = partition.deadwood;
        bestPartitionResult = partition;
      }
    }
  }
  
  const rest = sortedCards.filter((c) => c.id !== bestCard.id);
  
  return {
    card: bestCard,
    deadwood: bestDw,
    partition: bestPartitionResult!,
    rest,
  };
}
