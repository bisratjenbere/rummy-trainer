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

    for (const seed of seeds) {
      expect(() => playRandomGame(seed)).not.toThrow();
    }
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
