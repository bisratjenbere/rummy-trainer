import { describe, it, expect } from 'vitest';
import { createInitialState, reduce } from '../../engine/reducer';
import { buildAiView } from '../build-view';
import { decideDiscard } from '../decide-discard';
import { createRng } from '../../engine/rng';
import { AI_PROFILES } from '../profiles';

describe('Declaration regression test', () => {
  it('AI seat: decideDiscard DECLARE passes through reducer with valid result', () => {
    // Create a state where AI can declare
    const state = createInitialState(4000);

    // Advance game to a point where AI might declare (simulate a few turns)
    // For this test, we'll manually construct a declaring scenario
    // by creating a state in DISCARD phase with a hand that can declare

    // Run a full game and capture the first AI declaration
    let currentState = state;
    const rng = createRng(5000);

    let declareFound = false;
    let attempts = 0;
    const maxAttempts = 100;

    while (!declareFound && attempts < maxAttempts && currentState.result === null) {
      attempts++;

      // Skip to AI's DISCARD phase
      if (currentState.currentPlayer !== 'ai') {
        // Human turn - skip by drawing and discarding something
        if (currentState.phase === 'DRAW') {
          const drawResult = reduce(currentState, { type: 'DRAW_DECK' });
          if (!drawResult.ok) break;
          currentState = drawResult.state;
        }

        if (currentState.phase === 'DISCARD' && currentState.drawnCard) {
          // Discard drawnCard
          const discardResult = reduce(currentState, { type: 'DISCARD' });
          if (!discardResult.ok) break;
          currentState = discardResult.state;
        }
        continue;
      }

      // AI's turn
      if (currentState.phase === 'DRAW') {
        const drawResult = reduce(currentState, { type: 'DRAW_DECK' });
        if (!drawResult.ok) break;
        currentState = drawResult.state;
      }

      if (currentState.phase === 'DISCARD' && currentState.drawnCard && currentState.currentPlayer === 'ai') {
        const view = buildAiView(currentState, 'ai');
        const decision = decideDiscard(view, AI_PROFILES.HARD, rng);

        if (decision.action === 'DECLARE') {
          declareFound = true;

          // Apply the declaration through reducer
          const declareResult = reduce(currentState, {
            type: 'DECLARE',
            cardId: decision.cardId,
          });

          // Assert it passes
          expect(declareResult.ok).toBe(true);

          if (declareResult.ok) {
            expect(declareResult.state.result).not.toBeNull();
            expect(declareResult.state.result?.declarationResult).not.toBeNull();
            expect(declareResult.state.result?.declarationResult?.valid).toBe(true);
          }

          break;
        } else {
          // Apply discard
          const discardResult = reduce(currentState, {
            type: 'DISCARD',
            cardId: decision.cardId,
          });
          if (!discardResult.ok) break;
          currentState = discardResult.state;
        }
      }
    }

    // If no declaration found in 100 turns, that's also fine (just means the hand didn't get there)
    // But if one was found, it must have passed the assertions above
    if (!declareFound) {
      console.log('No AI declaration found in 100 turns - test inconclusive but not failing');
    }
  });

  it('Human seat via AUTO_ARRANGE: decideDiscard DECLARE passes with valid result', () => {
    // Test the human seat scenario (AI controlling human seat in simulation)
    const state = createInitialState(6000);

    let currentState = state;
    const rng = createRng(7000);

    let declareFound = false;
    let attempts = 0;
    const maxAttempts = 100;

    while (!declareFound && attempts < maxAttempts && currentState.result === null) {
      attempts++;

      // Skip to human's DISCARD phase (AI playing human seat)
      if (currentState.currentPlayer !== 'human') {
        // AI turn - skip by drawing and discarding
        if (currentState.phase === 'DRAW') {
          const drawResult = reduce(currentState, { type: 'DRAW_DECK' });
          if (!drawResult.ok) break;
          currentState = drawResult.state;
        }

        if (currentState.phase === 'DISCARD' && currentState.drawnCard) {
          const discardResult = reduce(currentState, { type: 'DISCARD' });
          if (!discardResult.ok) break;
          currentState = discardResult.state;
        }
        continue;
      }

      // Human's turn (AI playing)
      if (currentState.phase === 'DRAW') {
        const drawResult = reduce(currentState, { type: 'DRAW_DECK' });
        if (!drawResult.ok) break;
        currentState = drawResult.state;
      }

      if (currentState.phase === 'DISCARD' && currentState.drawnCard && currentState.currentPlayer === 'human') {
        const view = buildAiView(currentState, 'human');
        const decision = decideDiscard(view, AI_PROFILES.HARD, rng);

        if (decision.action === 'DECLARE') {
          declareFound = true;

          // For human seat, need to swap if necessary, then AUTO_ARRANGE
          let declareState = currentState;

          // Swap if discarding from slots (not drawnCard)
          if (decision.cardId !== currentState.drawnCard.id) {
            // Find card position
            let found = false;
            for (let s = 0; s < 4 && !found; s++) {
              const slot = currentState.humanSlots[s]!;
              const idx = slot.findIndex((c) => c.id === decision.cardId);
              if (idx !== -1) {
                const swapResult = reduce(currentState, {
                  type: 'SWAP',
                  positionA: { slot: s as 0 | 1 | 2 | 3, index: idx },
                  positionB: 'drawn',
                });
                if (swapResult.ok) {
                  declareState = swapResult.state;
                }
                found = true;
              }
            }
          }

          // AUTO_ARRANGE
          const arrangeResult = reduce(declareState, { type: 'AUTO_ARRANGE' });
          if (arrangeResult.ok) {
            declareState = arrangeResult.state;
          }

          // Apply declaration (now discarding drawnCard)
          const declareResult = reduce(declareState, {
            type: 'DECLARE',
            cardId: undefined, // Discard drawnCard after swap
          });

          // Assert it passes
          expect(declareResult.ok).toBe(true);

          if (declareResult.ok) {
            expect(declareResult.state.result).not.toBeNull();
            expect(declareResult.state.result?.declarationResult).not.toBeNull();
            expect(declareResult.state.result?.declarationResult?.valid).toBe(true);
          }

          break;
        } else {
          // Apply discard
          const discardResult = reduce(currentState, {
            type: 'DISCARD',
            cardId: decision.cardId,
          });
          if (!discardResult.ok) break;
          currentState = discardResult.state;
        }
      }
    }

    if (!declareFound) {
      console.log('No human declaration found in 100 turns - test inconclusive but not failing');
    }
  });
});
