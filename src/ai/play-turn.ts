import type { GameState, Player, Rng, TellEvent } from '../engine/types';
import type { AiProfile } from './types';
import { buildAiView } from './build-view';
import { decideDraw } from './decide-draw';
import { decideDiscard } from './decide-discard';
import { reduce } from '../engine/reducer';

/**
 * Play one complete AI turn (draw + discard/declare).
 *
 * Algorithm:
 * 1. Build AiView from current state.
 * 2. Decide draw (stock or discard pile).
 * 3. Apply draw action via reduce(), append PICK tell event if from discard.
 * 4. Decide discard or declare.
 * 5. Apply discard/declare action via reduce(), append tell event.
 * 6. Return updated game state.
 *
 * @param state - Current game state
 * @param side - Which player the AI is controlling ('ai' or 'human')
 * @param profile - AI difficulty profile
 * @param rng - Seeded RNG for decisions
 * @returns Updated game state after AI turn
 * @throws Error if game is over or if any reduce() call fails
 */
export function playAiTurn(
  state: GameState,
  side: Player,
  profile: AiProfile,
  rng: Rng
): GameState {
  // Validate: game must not be over
  if (state.result !== null) {
    throw new Error('Cannot play AI turn: game is already over');
  }

  // Step 1: Build view for draw decision
  const drawView = buildAiView(state, side);

  // Step 2: Decide draw
  const drawDecision = decideDraw(drawView, profile);

  // Step 3: Store turn number before actions
  const turnBeforeAction = state.turnCount;

  // Step 4: Apply draw action
  let currentState = state;

  if (drawDecision.source === 'DISCARD') {
    // Draw from discard pile
    const drawResult = reduce(currentState, {
      type: 'DRAW_DISCARD',
    });

    if (!drawResult.ok) {
      throw new Error(`AI draw from discard failed: ${drawResult.error}`);
    }

    currentState = drawResult.state;

    // Append PICK tell event
    const topDiscard =
      state.discardPile[state.discardPile.length - 1];
    if (!topDiscard) {
      throw new Error('No top discard card found');
    }

    const pickEvent: TellEvent = {
      turn: turnBeforeAction,
      type: 'PICK',
      cardId: topDiscard.id,
      reason: drawDecision.reason,
      reasonVisible: false,
    };

    currentState = {
      ...currentState,
      aiState: {
        ...currentState.aiState,
        tellLog: [...currentState.aiState.tellLog, pickEvent],
      },
    };
  } else {
    // Draw from stock
    const drawResult = reduce(currentState, {
      type: 'DRAW_DECK',
    });

    if (!drawResult.ok) {
      throw new Error(`AI draw from stock failed: ${drawResult.error}`);
    }

    currentState = drawResult.state;
  }

  // Step 5: Build view for discard decision (now with 14 cards)
  const discardView = buildAiView(currentState, side);

  // Step 6: Decide discard or declare
  const discardDecision = decideDiscard(discardView, profile, rng);

  // Step 7: Apply discard or declare action
  if (discardDecision.action === 'DECLARE') {
    // Determine which cardId to pass to DECLARE
    let declareCardId: string | undefined;

    if (side === 'human') {
      // Human seat: swap to put discard card in drawnCard, then discard drawnCard
      if (discardDecision.cardId !== currentState.drawnCard?.id) {
        // Find the slot position of the declared card
        let slotIndex = -1;
        let cardIndex = -1;

        for (let s = 0; s < 4; s++) {
          const slot = currentState.humanSlots[s];
          if (!slot) continue;
          const idx = slot.findIndex((c) => c.id === discardDecision.cardId);
          if (idx !== -1) {
            slotIndex = s;
            cardIndex = idx;
            break;
          }
        }

        if (slotIndex !== -1 && cardIndex !== -1) {
          // Swap this card with drawnCard
          const swapResult = reduce(currentState, {
            type: 'SWAP',
            positionA: { slot: slotIndex as 0 | 1 | 2 | 3, index: cardIndex },
            positionB: 'drawn',
          });

          if (!swapResult.ok) {
            throw new Error(`AI swap before declare failed: ${swapResult.error}`);
          }

          currentState = swapResult.state;
        }
      }

      // Now auto-arrange to get valid declaration slots
      const arrangeResult = reduce(currentState, {
        type: 'AUTO_ARRANGE',
      });

      if (!arrangeResult.ok) {
        throw new Error(`AI auto-arrange before declare failed: ${arrangeResult.error}`);
      }

      currentState = arrangeResult.state;

      // Discard drawnCard (after swap, this is the originally chosen card)
      declareCardId = undefined;
    } else {
      // AI seat: pass the cardId directly, DECLARE will handle the logic
      declareCardId = discardDecision.cardId;
    }

    // Apply declare action
    const declareResult = reduce(currentState, {
      type: 'DECLARE',
      cardId: declareCardId,
    });

    if (!declareResult.ok) {
      throw new Error(`AI declare failed: ${declareResult.error}`);
    }

    currentState = declareResult.state;

    // Append DECLARE tell event
    const declareEvent: TellEvent = {
      turn: turnBeforeAction,
      type: 'DECLARE',
      cardId: discardDecision.cardId,
      reason: 'DECLARE',
      reasonVisible: false,
    };

    currentState = {
      ...currentState,
      aiState: {
        ...currentState.aiState,
        tellLog: [...currentState.aiState.tellLog, declareEvent],
      },
    };
  } else {
    // Apply discard action
    const discardResult = reduce(currentState, {
      type: 'DISCARD',
      cardId: discardDecision.cardId,
    });

    if (!discardResult.ok) {
      throw new Error(`AI discard failed: ${discardResult.error}`);
    }

    currentState = discardResult.state;

    // Append DISCARD tell event
    const discardEvent: TellEvent = {
      turn: turnBeforeAction,
      type: 'DISCARD',
      cardId: discardDecision.cardId,
      reason: discardDecision.reason,
      reasonVisible: false,
    };

    currentState = {
      ...currentState,
      aiState: {
        ...currentState.aiState,
        tellLog: [...currentState.aiState.tellLog, discardEvent],
      },
    };
  }

  return currentState;
}
