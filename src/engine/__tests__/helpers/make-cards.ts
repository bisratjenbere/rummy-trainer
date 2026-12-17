import type { Card } from "../../types";
import { createDecks, applyWildRank } from "../../cards";

/**
 * Parse card shorthand notation and create cards with correct wildRank flags.
 * Shorthand format: rank + suit (e.g., "5H", "10D", "KC", "JK" for joker)
 * This ensures cards have correct isWildJoker flags for the given wildRank.
 * 
 * @param shorthand - Array of card strings like ["5H", "6H", "7H"]
 * @param wildRank - The wild rank (1-13)
 * @returns Array of Card objects with correct wild flags
 */
export function makeCards(shorthand: string[], wildRank: number): Card[] {
  // Create full decks and apply wildRank
  const allCards = applyWildRank(createDecks(), wildRank);
  
  // Build a lookup map: shorthand -> card
  const cardMap = new Map<string, Card>();
  
  for (const card of allCards) {
    const short = cardToShorthand(card);
    // Use the first occurrence of each card (deck 1 preferred)
    if (!cardMap.has(short)) {
      cardMap.set(short, card);
    }
  }
  
  // Map shorthand to cards
  const result: Card[] = [];
  for (const short of shorthand) {
    const card = cardMap.get(short);
    if (!card) {
      throw new Error(`Invalid card shorthand: ${short}`);
    }
    result.push(card);
  }
  
  return result;
}

/**
 * Convert a card to shorthand notation.
 */
function cardToShorthand(card: Card): string {
  if (card.isPrintedJoker) {
    return "JK";
  }
  
  const rankStr = card.rank === 1 ? "A" : 
                  card.rank === 11 ? "J" :
                  card.rank === 12 ? "Q" :
                  card.rank === 13 ? "K" :
                  card.rank.toString();
  
  const suitStr = card.suit === "hearts" ? "H" :
                  card.suit === "diamonds" ? "D" :
                  card.suit === "clubs" ? "C" :
                  card.suit === "spades" ? "S" :
                  "";
  
  return rankStr + suitStr;
}
