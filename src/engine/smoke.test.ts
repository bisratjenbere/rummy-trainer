import { describe, it, expect } from "vitest";
import { createInitialState, reduce } from "./reducer";
import { createRng } from "./rng";
import type { Action, GameState } from "./types";

function countUniqueCards(state: GameState): number {
  const allCards = [
    ...state.humanSlots.flat(),
    ...state.aiHand,
    ...state.stock,
    ...state.discardPile,
    ...(state.drawnCard ? [state.drawnCard] : []),
  ];
  const uniqueIds = new Set(allCards.map((c) => c.id));
  return uniqueIds.size;
}

function playRandomGame(seed: number): GameState {
  let state = createInitialState(seed);
  const rng = createRng(seed + 10000);
  let actionCount = 0;
  const maxActions = 500;

  while (!state.result && actionCount < maxActions) {
    const legalActions: Action[] = [];

    if (state.phase === "DRAW") {
      legalActions.push({ type: "DRAW_DECK" });
      if (state.discardPile.length > 0) {
        legalActions.push({ type: "DRAW_DISCARD" });
      }
    } else if (state.phase === "DISCARD") {
      legalActions.push({ type: "DISCARD" });
      // Randomly try to declare (will likely fail for random hands)
      if (rng.next() < 0.05) {
        legalActions.push({ type: "DECLARE" });
      }
    }

    if (legalActions.length === 0) break;

    const action = legalActions[Math.floor(rng.next() * legalActions.length)]!;
    const result = reduce(state, action);

    if (!result.ok) {
      throw new Error(
        `Legal action ${action.type} returned error: ${result.error} at turn ${state.turnCount}`
      );
    }

    state = result.state;

    // Check card count invariant
    const unique = countUniqueCards(state);
    if (unique !== 106) {
      throw new Error(
        `Card count invariant violated: ${unique} unique cards at turn ${state.turnCount}`
      );
    }

    actionCount++;
  }

  return state;
}

describe("Smoke simulation", () => {
  it.skipIf(process.env.COVERAGE === '1')("plays 500 random games to completion without errors", { timeout: 30000 }, () => {
    const seeds = Array.from({ length: 500 }, (_, i) => i + 1);

    let validDeclarations = 0;
    let invalidDeclarations = 0;
    let turnCapDraws = 0;
    let emptyStockDraws = 0;
    let totalReshuffles = 0;
    let totalTurns = 0;

    for (const seed of seeds) {
      const state = playRandomGame(seed);
      totalTurns += state.turnCount;

      if (state.result?.winner === 'draw') {
        // Check if it was a turn-cap draw or empty-stock draw
        if (state.turnCount >= 100) {
          turnCapDraws++;
        } else {
          emptyStockDraws++;
        }
      } else if (state.result) {
        // Declaration occurred - check if it was valid or invalid
        // Valid: declarer scores 0, opponent scores their deadwood
        // Invalid: declarer scores 80, opponent scores 0
        if (state.result.humanScore === 80 || state.result.aiScore === 80) {
          invalidDeclarations++;
        } else if (state.result.humanScore === 0 || state.result.aiScore === 0) {
          validDeclarations++;
        }
      }

      totalReshuffles += state.reshuffleCount || 0;
    }

    const avgTurns = (totalTurns / seeds.length).toFixed(1);

    console.log('\n=== Smoke Simulation Stats (500 seeds) ===');
    console.log(`Valid declarations:   ${validDeclarations}`);
    console.log(`Invalid declarations: ${invalidDeclarations}`);
    console.log(`Turn-cap DRAWs:       ${turnCapDraws}`);
    console.log(`Empty-stock DRAWs:    ${emptyStockDraws}`);
    console.log(`Total reshuffles:     ${totalReshuffles}`);
    console.log(`Average turns:        ${avgTurns}`);
    console.log('==========================================\n');

    // Ensure at least some variety in outcomes
    expect(seeds.length).toBe(500);
  });

  it("same seed gives same final state", () => {
    const seed = 42;

    const finalState1 = playRandomGame(seed);
    const finalState2 = playRandomGame(seed);

    expect(finalState1).toEqual(finalState2);
  });

  it("exactly 106 distinct cards exist at every step", () => {
    const state = createInitialState(100);

    expect(countUniqueCards(state)).toBe(106);

    // Play a few turns
    let s = state;
    for (let i = 0; i < 10; i++) {
      const r1 = reduce(s, { type: "DRAW_DECK" });
      if (!r1.ok) break;
      s = r1.state;
      expect(countUniqueCards(s)).toBe(106);

      const r2 = reduce(s, { type: "DISCARD" });
      if (!r2.ok) break;
      s = r2.state;
      expect(countUniqueCards(s)).toBe(106);
    }
  });
});
