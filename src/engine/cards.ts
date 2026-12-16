import type { Card, Suit } from './types';
import { DECK_COUNT } from './constants';

/**
 * Creates a full double deck of 106 cards (2 × 52 suited cards + 2 printed jokers).
 * All cards are initialized with isWildJoker: false.
 * Call applyWildRank() to set wild joker flags.
 */
export function createDecks(): readonly Card[] {
  const cards: Card[] = [];
  const suits: readonly Suit[] = ['hearts', 'diamonds', 'clubs', 'spades'];

  for (let deckNum = 1; deckNum <= DECK_COUNT; deckNum++) {
    // Create suited cards (ranks 1-13)
    for (const suit of suits) {
      for (let rank = 1; rank <= 13; rank++) {
        const id = `deck${deckNum}_${suit}_${rank}`;
        const points = calculateBasePoints(rank);
        
        cards.push({
          id,
          deck: deckNum as 1 | 2,
          suit,
          rank,
          points,
          isPrintedJoker: false,
          isWildJoker: false,
        });
      }
    }

    // Create printed joker for this deck
    cards.push({
      id: `deck${deckNum}_joker_0`,
      deck: deckNum as 1 | 2,
      suit: 'joker',
      rank: 0,
      points: 0,
      isPrintedJoker: true,
      isWildJoker: false,
    });
  }

  return cards;
}

/**
 * Applies wild joker designation to cards matching the given wildRank.
 * Returns a new array with updated isWildJoker and points flags.
 * Points are recalculated from each card's base rank.
 * Printed jokers are never wild jokers.
 * 
 * @param cards - Array of cards to process
 * @param wildRank - Rank to designate as wild (1-13 inclusive)
 * @throws RangeError if wildRank < 1 or wildRank > 13
 */
export function applyWildRank(
  cards: readonly Card[],
  wildRank: number
): readonly Card[] {
  if (wildRank < 1 || wildRank > 13) {
    throw new RangeError(`wildRank must be between 1 and 13, got ${wildRank}`);
  }

  return cards.map((card) => {
    // Printed jokers never change
    if (card.isPrintedJoker) {
      return card;
    }

    const isWild = card.rank === wildRank;
    const basePoints = calculateBasePoints(card.rank);
    const points = isWild ? 0 : basePoints;

    return {
      ...card,
      isWildJoker: isWild,
      points,
    };
  });
}

/**
 * Calculates base points for a card rank.
 * A (1), 10, J (11), Q (12), K (13) = 10 points
 * 2-9 = face value
 * Jokers (0) = 0 points
 */
function calculateBasePoints(rank: number): number {
  if (rank === 0) {
    return 0; // joker
  }
  if (rank === 1 || rank >= 10) {
    return 10; // A, 10, J, Q, K
  }
  return rank; // 2-9
}
