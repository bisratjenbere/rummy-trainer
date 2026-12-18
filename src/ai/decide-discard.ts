import type { AiView, AiProfile, DiscardDecision } from './types';
import type { Card, Rng, DiscardOption } from '../engine/types';
import { discardOptions, isolated } from '../engine/discard-options';
import { arrangeHand } from '../engine/arrange';
import { evaluateDeclaration } from '../engine/declaration';
import { isNearSameSuit, isSameRankOtherSuit } from '../engine/proximity';
import { finishingHand } from '../engine/finishing-hand';
import { compareScoredOptions } from './comparator';
import type { ScoredOption } from './comparator';

/**
 * Decide which card to discard or declare.
 *
 * Algorithm:
 * 1. Call rng.next() once at the start (RNG discipline).
 * 2. Check all discard candidates for valid declarations.
 * 3. If can declare, pick highest-point finishing discard.
 * 4. Otherwise score all candidates with feed/safe penalties.
 * 5. Sort by comparator, optionally pick second-best (mistake).
 * 6. Determine reason code by comparing with baseline.
 *
 * @param view - AI's view of the game (14 cards in hand)
 * @param profile - Difficulty profile
 * @param rng - Seeded RNG (advanced exactly once)
 * @returns Discard or declare decision with card and reason
 */
export function decideDiscard(
  view: AiView,
  profile: AiProfile,
  rng: Rng
): DiscardDecision {
  // RNG discipline: call next() exactly once at the start, every path
  const rngValue = rng.next();

  // Step 1: Build all discard candidates from hand (13) + drawnCard (1) = 14 total
  if (!view.drawnCard) {
    throw new Error('decideDiscard called without drawnCard');
  }

  const allCards = [...view.hand, view.drawnCard];
  const options = discardOptions(allCards, view.wildRank);

  // Step 2: Check for valid declarations using finishingHand
  const validDeclarations: Array<{ option: DiscardOption; points: number }> = [];

  for (const option of options) {
    if (option.deadwood === 0) {
      // Compute the 13-card finishing hand using the shared function
      const finishing = finishingHand(view.hand, view.drawnCard, option.card.id);
      const arranged = arrangeHand(finishing, view.wildRank);
      const result = evaluateDeclaration(arranged.slots, view.wildRank);
      if (result.valid) {
        validDeclarations.push({ option, points: option.points });
      }
    }
  }

  // If can declare, pick highest-point finishing discard (ties: lowest id)
  if (validDeclarations.length > 0) {
    validDeclarations.sort((a, b) => {
      if (a.points !== b.points) return b.points - a.points; // Higher points first
      return a.option.card.id.localeCompare(b.option.card.id); // Lower id first
    });

    const best = validDeclarations[0];
    if (!best) {
      throw new Error('No valid declaration found after sorting');
    }

    return {
      action: 'DECLARE',
      cardId: best.option.card.id,
      reason: 'DECLARE',
    };
  }

  // Step 3: Build card lookup for opponent history
  const allVisibleCards = new Map<string, Card>();
  for (const card of view.hand) {
    allVisibleCards.set(card.id, card);
  }
  for (const card of view.discardPile) {
    allVisibleCards.set(card.id, card);
  }

  // Step 4: Score all candidates
  const scored: ScoredOption[] = [];

  for (const option of options) {
    // Compute feedRisk: 1 if card is near any picked card
    let feedRisk = 0;
    for (const pickedCard of view.opponentPickedFromDiscardHistory) {
      if (
        isNearSameSuit(option.card, pickedCard, 2) ||
        isSameRankOtherSuit(option.card, pickedCard)
      ) {
        feedRisk = 1;
        break;
      }
    }

    // Compute safe: 1 if card is near any recent discard (last 3)
    let safe = 0;
    const recentDiscards = view.opponentDiscardedHistory.slice(-3);
    for (const discardedCard of recentDiscards) {
      if (isNearSameSuit(option.card, discardedCard, 2)) {
        safe = 1;
        break;
      }
    }

    // Score = deadwood + feedPenalty * feedRisk - safeBonus * safe
    const score =
      option.deadwood +
      profile.feedPenalty * feedRisk -
      profile.safeBonus * safe;

    scored.push({ option, score, feedRisk, safe });
  }

  // Step 5: Sort candidates by comparator
  scored.sort(compareScoredOptions);

  if (scored.length === 0) {
    throw new Error('No discard candidates available');
  }

  // Step 6: Choose best or second-best (mistake)
  let final = scored[0];
  if (!final) {
    throw new Error('No scored candidate found');
  }

  let isMistake = false;

  if (
    profile.mistakeRate > 0 &&
    rngValue < profile.mistakeRate &&
    scored.length >= 2
  ) {
    const secondBest = scored[1];
    if (secondBest) {
      final = secondBest;
      isMistake = true;
    }
  }

  // Step 7: Determine reason code
  if (isMistake) {
    return {
      action: 'DISCARD',
      cardId: final.option.card.id,
      reason: 'MISTAKE',
    };
  }

  // Compute baseline choice (no feed/safe adjustments)
  const baseline: ScoredOption[] = scored.map((s) => ({
    ...s,
    score: s.option.deadwood, // Baseline: only deadwood matters
  }));
  baseline.sort(compareScoredOptions);
  const baselineChoice = baseline[0];

  if (!baselineChoice) {
    throw new Error('No baseline candidate found');
  }

  // Compare final choice with baseline to determine reason
  if (final.option.card.id !== baselineChoice.option.card.id) {
    // Choice differs from baseline
    if (baselineChoice.feedRisk === 1) {
      return {
        action: 'DISCARD',
        cardId: final.option.card.id,
        reason: 'FEED_AVOIDED',
      };
    } else {
      return {
        action: 'DISCARD',
        cardId: final.option.card.id,
        reason: 'SAFE_DUMP',
      };
    }
  } else if (
    isolated(final.option.card, view.hand, view.wildRank) &&
    final.option.points >= 10
  ) {
    return {
      action: 'DISCARD',
      cardId: final.option.card.id,
      reason: 'ISOLATED_HIGH_DUMP',
    };
  } else {
    return {
      action: 'DISCARD',
      cardId: final.option.card.id,
      reason: 'MIN_DEADWOOD',
    };
  }
}
