import type { Card } from './types';

/**
 * Compute the 13-card finishing hand after a discard during a declaration.
 * This logic must match exactly what DECLARE does in the reducer.
 *
 * Rules:
 * - If cardId is drawnCard.id: finishingHand = hand13 (unchanged)
 * - If cardId is in hand13: finishingHand = hand13 with that card replaced by drawnCard
 * - If cardId is neither: throw (invalid state)
 *
 * @param hand13 - The 13 held cards
 * @param drawnCard - The 14th card just drawn
 * @param cardId - The card being discarded
 * @returns The 13 cards that remain after the finishing discard
 */
export function finishingHand(
  hand13: readonly Card[],
  drawnCard: Card,
  cardId: string
): readonly Card[] {
  if (hand13.length !== 13) {
    throw new Error(`finishingHand requires exactly 13 cards, got ${hand13.length}`);
  }

  // Case 1: Discarding drawnCard -> keep hand13 unchanged
  if (cardId === drawnCard.id) {
    return hand13;
  }

  // Case 2: Discarding from hand13 -> replace that card with drawnCard
  const cardIndex = hand13.findIndex((c) => c.id === cardId);
  if (cardIndex !== -1) {
    return hand13.map((c) => (c.id === cardId ? drawnCard : c));
  }

  // Case 3: Invalid - card not found
  throw new Error(`finishingHand: cardId ${cardId} not found in hand or drawnCard`);
}
