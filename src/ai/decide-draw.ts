import type { AiView, AiProfile, DrawDecision } from './types';
import { deadwood, bestPartition, bestDiscard } from '../engine/partition';
import { classifyMeld } from '../engine/classify';
import { arrangeHand } from '../engine/arrange';
import { evaluateDeclaration } from '../engine/declaration';
import type { Card } from '../engine/types';

/**
 * Decide whether to draw from stock or discard pile.
 *
 * Algorithm:
 * 1. Compute current deadwood and check if hand has a pure sequence.
 * 2. Simulate drawing the top discard card.
 * 3. Check if it wins immediately, completes a pure sequence, or meets threshold.
 * 4. Otherwise draw from stock.
 *
 * @param view - AI's view of the game (13 cards in hand)
 * @param profile - Difficulty profile
 * @returns Draw decision with source and reason
 */
export function decideDraw(view: AiView, profile: AiProfile): DrawDecision {
  const hand13 = view.hand;

  // Edge case: empty discard pile
  if (view.discardPile.length === 0) {
    return { source: 'STOCK', reason: 'DRAW_DECK' };
  }

  // Step 1: Compute current state
  const current = deadwood(hand13, view.wildRank);
  const currentPartition = bestPartition(hand13, view.wildRank);
  const hadPure = currentPartition.melds.some(
    (meld: readonly Card[]) => classifyMeld(meld, view.wildRank).kind === 'PURE_SEQUENCE'
  );

  // Step 2: Simulate drawing top discard
  const topDiscard = view.discardPile[view.discardPile.length - 1];
  if (!topDiscard) {
    return { source: 'STOCK', reason: 'DRAW_DECK' };
  }

  const hand14 = [...hand13, topDiscard];
  const sim = bestDiscard(hand14, view.wildRank);

  // Step 3: Compute gain and checks
  const gain = current - sim.deadwood;

  // Check if drawing wins immediately
  const winsNow =
    sim.deadwood === 0 &&
    evaluateDeclaration(
      arrangeHand(sim.rest, view.wildRank).slots,
      view.wildRank
    ).valid;

  if (winsNow) {
    return { source: 'DISCARD', reason: 'WINS_NOW' };
  }

  // Check if drawing completes a pure sequence
  const completesPure =
    !hadPure &&
    sim.partition.melds.some(
      (meld: readonly Card[]) => classifyMeld(meld, view.wildRank).kind === 'PURE_SEQUENCE'
    );

  if (completesPure) {
    return { source: 'DISCARD', reason: 'COMPLETES_PURE' };
  }

  // Check if gain meets threshold
  if (gain >= profile.pickThreshold) {
    return { source: 'DISCARD', reason: 'DEADWOOD_REDUCTION' };
  }

  // Default: draw from stock
  return { source: 'STOCK', reason: 'DRAW_DECK' };
}
