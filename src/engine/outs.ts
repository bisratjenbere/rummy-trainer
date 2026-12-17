import type { Card, OutsAnalysis, Triangle } from './types';
import { createDecks } from './cards';
import { isNearSameSuit, isSameRankOtherSuit } from './proximity';

/**
 * Returns the sequence outs for a same-suit consecutive pair.
 * Returns deck-1 copies of distinct cards that complete a pure 3-run.
 * 
 * For consecutive ranks r, r+1:
 * - Rank r-1 (if >= 1 or r-1 is Ace as 14)
 * - Rank r+2 (if <= 13 or r+2 wraps to Ace as 1)
 * 
 * Handles Ace as 1 or 14.
 * 
 * @param cardA - First card
 * @param cardB - Second card
 * @returns Array of out cards (deck-1 copies)
 */
export function sequenceOuts(cardA: Card, cardB: Card): readonly Card[] {
  // Must be same suit
  if (cardA.suit !== cardB.suit || cardA.suit === 'joker') {
    return [];
  }

  // Must be consecutive
  const [lower, higher] = cardA.rank < cardB.rank ? [cardA, cardB] : [cardB, cardA];

  const lowerRank = lower.rank;
  const higherRank = higher.rank;

  // Check if consecutive (handling Ace as 1 or 14)
  const isConsecutive =
    higherRank === lowerRank + 1 || // Normal consecutive
    (lowerRank === 1 && higherRank === 13) || // Ace low to King (K-A as high)
    (lowerRank === 12 && higherRank === 13); // Q-K

  if (!isConsecutive && !(lowerRank === 1 && higherRank === 13)) {
    return [];
  }

  const suit = cardA.suit;
  const outs: Card[] = [];

  // Get all cards (deck 1 only for outs)
  const allCards = createDecks();
  const deck1Cards = allCards.filter((c) => c.deck === 1);

  // For K-A (Ace high): Q completes it
  if (lowerRank === 1 && higherRank === 13) {
    const queenCard = deck1Cards.find((c) => c.rank === 12 && c.suit === suit);
    if (queenCard) {
      outs.push(queenCard);
    }
    return outs;
  }

  // Normal consecutive: r, r+1
  // Outs: r-1 and r+2

  // r-1 (if valid)
  const lowerOut = lowerRank - 1;
  if (lowerOut >= 1) {
    const card = deck1Cards.find((c) => c.rank === lowerOut && c.suit === suit);
    if (card) {
      outs.push(card);
    }
  } else if (lowerOut === 0 && lowerRank === 1) {
    // Can't go below Ace (rank 1)
  }

  // r+2 (if valid)
  const higherOut = higherRank + 1;
  if (higherOut <= 13) {
    const card = deck1Cards.find((c) => c.rank === higherOut && c.suit === suit);
    if (card) {
      outs.push(card);
    }
  } else if (higherOut === 14 && higherRank === 13) {
    // K+1 = 14 (Ace high)
    const aceCard = deck1Cards.find((c) => c.rank === 1 && c.suit === suit);
    if (aceCard) {
      outs.push(aceCard);
    }
  }

  // For 2-3: can complete with A (low) or 4
  if (lowerRank === 2 && higherRank === 3) {
    const aceCard = deck1Cards.find((c) => c.rank === 1 && c.suit === suit);
    if (aceCard && !outs.some((c) => c.rank === 1 && c.suit === suit)) {
      outs.push(aceCard);
    }
  }

  // For Q-K: can complete with J or A (high)
  if (lowerRank === 12 && higherRank === 13) {
    const aceCard = deck1Cards.find((c) => c.rank === 1 && c.suit === suit);
    if (aceCard && !outs.some((c) => c.rank === 1 && c.suit === suit)) {
      outs.push(aceCard);
    }
  }

  return outs;
}

/**
 * Counts outs for a hand: open-ended pairs, edge pairs, and triangles.
 * Filters out printed jokers and wild-rank cards before analysis.
 * 
 * @param hand - Array of cards to analyze
 * @param wildRank - Current wild rank (1-13)
 * @returns OutsAnalysis with pairs and triangles
 */
export function countOuts(hand: readonly Card[], wildRank: number): OutsAnalysis {
  // Filter out jokers and wild-rank cards
  const naturalCards = hand.filter(
    (c) => !c.isPrintedJoker && c.rank !== wildRank
  );

  const openEndedPairs: [Card, Card][] = [];
  const edgePairs: [Card, Card][] = [];
  const triangles: Triangle[] = [];

  // Find all same-suit consecutive pairs
  for (let i = 0; i < naturalCards.length; i++) {
    for (let j = i + 1; j < naturalCards.length; j++) {
      const cardA = naturalCards[i];
      const cardB = naturalCards[j];

      if (!cardA || !cardB) continue;

      // Check if consecutive same suit
      if (isNearSameSuit(cardA, cardB, 1) && Math.abs(cardA.rank - cardB.rank) === 1) {
        const outs = sequenceOuts(cardA, cardB);

        if (outs.length === 2) {
          openEndedPairs.push([cardA, cardB]);

          // Check for triangles: third card with different suit, rank r or r+1
          const [lower, higher] = cardA.rank < cardB.rank ? [cardA, cardB] : [cardB, cardA];

          for (const thirdCard of naturalCards) {
            if (thirdCard === cardA || thirdCard === cardB) continue;

            if (
              isSameRankOtherSuit(lower, thirdCard) ||
              isSameRankOtherSuit(higher, thirdCard)
            ) {
              // Triangle: add sequence outs + set outs for the third card's rank
              const allCards = createDecks();
              const deck1Cards = allCards.filter((c) => c.deck === 1);

              // Set outs: remaining suits for the third card's rank
              const thirdRank = thirdCard.rank;
              const thirdSuit = thirdCard.suit;
              const pairSuit = cardA.suit;

              // Find the two suits not in {pairSuit, thirdSuit}
              const usedSuits = new Set([pairSuit, thirdSuit]);
              const setOuts = deck1Cards.filter(
                (c) => c.rank === thirdRank && !usedSuits.has(c.suit)
              );

              // Combine sequence outs + set outs
              const triangleOuts = [...outs, ...setOuts];

              triangles.push({
                type: 'triangle',
                pair: [cardA, cardB],
                third: thirdCard,
                outs: triangleOuts,
              });

              break; // Only count one triangle per pair
            }
          }
        } else if (outs.length === 1) {
          edgePairs.push([cardA, cardB]);
        }
      }
    }
  }

  return {
    openEndedPairs,
    edgePairs,
    triangles,
  };
}

/**
 * Calculates live outs: how many unseen copies remain.
 * Visible = own hand + discard pile + opponent's picked cards.
 * Each distinct card exists twice (2 decks).
 * 
 * @param outs - Array of out cards
 * @param visibleCards - Cards that are visible (hand + discard + opponent picks)
 * @returns Object with distinct card count and total unseen copies
 */
export function liveOuts(
  outs: readonly Card[],
  visibleCards: readonly Card[]
): { cards: number; copies: number } {
  let distinctCards = 0;
  let totalCopies = 0;

  // For each out card, count visible copies (match by suit + rank)
  const processedOuts = new Set<string>();

  for (const out of outs) {
    const key = `${out.suit}_${out.rank}`;
    if (processedOuts.has(key)) continue;
    processedOuts.add(key);

    // Count visible copies
    const visibleCount = visibleCards.filter(
      (c) => c.suit === out.suit && c.rank === out.rank
    ).length;

    // Remaining copies
    const remaining = Math.max(0, 2 - visibleCount);

    if (remaining > 0) {
      distinctCards++;
      totalCopies += remaining;
    }
  }

  return {
    cards: distinctCards,
    copies: totalCopies,
  };
}
