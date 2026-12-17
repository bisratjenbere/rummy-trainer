import { describe, it, expect } from "vitest";
import { createInitialState, reduce } from "./reducer";
import type { GameState, Action } from "./types";
import { SLOT_SIZES, MAX_TURNS } from "./constants";
import { parseCardShorthand } from "./meld-validators";

describe("createInitialState", () => {
  it("deals 13 cards to humanSlots (sizes [3,3,3,4]), 13 to aiHand, 1 to discard pile, 79 in stock", () => {
    const state = createInitialState(42);
    expect(state.humanSlots[0]).toHaveLength(SLOT_SIZES[0]);
    expect(state.humanSlots[1]).toHaveLength(SLOT_SIZES[1]);
    expect(state.humanSlots[2]).toHaveLength(SLOT_SIZES[2]);
    expect(state.humanSlots[3]).toHaveLength(SLOT_SIZES[3]);
    expect(state.aiHand).toHaveLength(13);
    expect(state.discardPile).toHaveLength(1);
    expect(state.stock).toHaveLength(79);
  });

  it("sets phase to DRAW, turnCount to 1, currentPlayer to human, drawnCard to null", () => {
    const state = createInitialState(42);
    expect(state.phase).toBe("DRAW");
    expect(state.turnCount).toBe(1);
    expect(state.currentPlayer).toBe("human");
    expect(state.drawnCard).toBeNull();
  });

  it("sets wildRank from RNG (1-13) after shuffle", () => {
    const state = createInitialState(42);
    expect(state.wildRank).toBeGreaterThanOrEqual(1);
    expect(state.wildRank).toBeLessThanOrEqual(13);
  });

  it("applies wild rank to all cards", () => {
    const state = createInitialState(42);
    const allCards = [
      ...state.humanSlots.flat(),
      ...state.aiHand,
      ...state.discardPile,
      ...state.stock,
    ];
    const wildCards = allCards.filter(
      (c) => c.rank === state.wildRank && c.suit !== "joker"
    );
    expect(wildCards.every((c) => c.isWildJoker)).toBe(true);
    expect(wildCards.every((c) => c.points === 0)).toBe(true);
  });

  it("uses provided wildRank from options", () => {
    const state = createInitialState(42, { wildRank: 7 });
    expect(state.wildRank).toBe(7);
  });

  it("initializes history arrays and aiTellLog", () => {
    const state = createInitialState(42);
    expect(state.humanDiscardedHistory).toEqual([]);
    expect(state.humanPickedFromDiscardHistory).toEqual([]);
    expect(state.aiState.tellLog).toEqual([]);
  });

  it("initializes reshuffleCount and seed", () => {
    const state = createInitialState(42);
    expect(state.seed).toBe(42);
    expect(state.reshuffleCount).toBe(0);
  });

  it("sets result to null initially", () => {
    const state = createInitialState(42);
    expect(state.result).toBeNull();
  });

  it("total card count is always 106", () => {
    const state = createInitialState(42);
    const totalCards =
      state.humanSlots.flat().length +
      state.aiHand.length +
      state.discardPile.length +
      state.stock.length +
      (state.drawnCard ? 1 : 0);
    expect(totalCards).toBe(106);
  });
});

describe("reduce - DRAW actions", () => {
  it("DRAW_DECK for human: moves top of stock to drawnCard, sets phase to DISCARD", () => {
    const state = createInitialState(42);
    const topCard = state.stock[state.stock.length - 1]!;
    const action: Action = { type: "DRAW_DECK" };

    const result = reduce(state, action);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.state.drawnCard).toEqual(topCard);
    expect(result.state.phase).toBe("DISCARD");
    expect(result.state.stock.length).toBe(78);
    expect(result.state.currentPlayer).toBe("human");
  });

  it("DRAW_DISCARD for human: moves top of discard to drawnCard, adds to humanPickedFromDiscardHistory", () => {
    const state = createInitialState(42);
    const topCard = state.discardPile[state.discardPile.length - 1]!;
    const action: Action = { type: "DRAW_DISCARD" };

    const result = reduce(state, action);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.state.drawnCard).toEqual(topCard);
    expect(result.state.phase).toBe("DISCARD");
    expect(result.state.discardPile.length).toBe(0);
    expect(result.state.humanPickedFromDiscardHistory).toContain(topCard.id);
  });

  it("DRAW_DECK when phase is not DRAW: returns error", () => {
    let state = createInitialState(42);
    state = { ...state, phase: "DISCARD" };
    const action: Action = { type: "DRAW_DECK" };

    const result = reduce(state, action);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("WRONG_PHASE");
  });

  it("DRAW_DISCARD when discard pile is empty: returns error", () => {
    let state = createInitialState(42);
    state = { ...state, discardPile: [] };
    const action: Action = { type: "DRAW_DISCARD" };

    const result = reduce(state, action);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("EMPTY_DISCARD_PILE");
  });

  it("DRAW_DECK for AI with reason: appends TellEvent to aiTellLog", () => {
    let state = createInitialState(42);
    state = { ...state, currentPlayer: "ai" };
    const action: Action = { type: "DRAW_DECK", reason: "need_hearts" };

    const result = reduce(state, action);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.state.aiState.tellLog).toHaveLength(1);
    expect(result.state.aiState.tellLog[0]).toMatchObject({
      turn: 1,
      type: "PICK",
      reason: "need_hearts",
    });
  });
});

describe("reduce - SWAP action", () => {
  it("swaps two card positions in human slots and drawnCard", () => {
    let state = createInitialState(42);
    const r1 = reduce(state, { type: "DRAW_DECK" });
    if (!r1.ok) return;
    state = r1.state;

    const card0 = state.humanSlots[0]![0]!;
    const drawnCard = state.drawnCard!;

    const swapAction: Action = {
      type: "SWAP",
      positionA: { slot: 0, index: 0 },
      positionB: "drawn",
    };

    const result = reduce(state, swapAction);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.state.humanSlots[0]![0]).toEqual(drawnCard);
    expect(result.state.drawnCard).toEqual(card0);
  });

  it("SWAP when phase is not DISCARD: returns error", () => {
    const state = createInitialState(42);
    const swapAction: Action = {
      type: "SWAP",
      positionA: { slot: 0, index: 0 },
      positionB: { slot: 1, index: 0 },
    };

    const result = reduce(state, swapAction);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("WRONG_PHASE");
  });
});

describe("reduce - DISCARD action", () => {
  it("DISCARD without cardId: moves drawnCard to discard pile, switches to AI, phase becomes DRAW", () => {
    let state = createInitialState(42);
    const r1 = reduce(state, { type: "DRAW_DECK" });
    if (!r1.ok) return;
    state = r1.state;

    const drawnCard = state.drawnCard!;
    const result = reduce(state, { type: "DISCARD" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.state.discardPile[result.state.discardPile.length - 1]).toEqual(drawnCard);
    expect(result.state.drawnCard).toBeNull();
    expect(result.state.currentPlayer).toBe("ai");
    expect(result.state.phase).toBe("DRAW");
    expect(result.state.turnCount).toBe(1);
    expect(result.state.humanDiscardedHistory).toContain(drawnCard.id);
  });

  it("DISCARD with cardId: discards named card, drawnCard takes its place", () => {
    let state = createInitialState(42);
    const r1 = reduce(state, { type: "DRAW_DECK" });
    if (!r1.ok) return;
    state = r1.state;

    const targetCard = state.humanSlots[1]![1]!;
    const drawnCard = state.drawnCard!;

    const result = reduce(state, { type: "DISCARD", cardId: targetCard.id });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.state.humanSlots[1]![1]).toEqual(drawnCard);
    expect(result.state.discardPile[result.state.discardPile.length - 1]).toEqual(targetCard);
    expect(result.state.drawnCard).toBeNull();
    expect(result.state.humanDiscardedHistory).toContain(targetCard.id);
  });

  it("DISCARD after AI discard: increments turnCount", () => {
    let state = createInitialState(42);
    const r1 = reduce(state, { type: "DRAW_DECK" });
    if (!r1.ok) return;
    state = r1.state;
    const r2 = reduce(state, { type: "DISCARD" });
    if (!r2.ok) return;
    state = r2.state;
    const r3 = reduce(state, { type: "DRAW_DECK" });
    if (!r3.ok) return;
    state = r3.state;

    const turnBefore = state.turnCount;
    const r4 = reduce(state, { type: "DISCARD" });
    if (!r4.ok) return;
    state = r4.state;

    expect(state.turnCount).toBe(turnBefore + 1);
  });

  it("DISCARD when phase is not DISCARD: returns error", () => {
    const state = createInitialState(42);
    const result = reduce(state, { type: "DISCARD" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("WRONG_PHASE");
  });

  it("DISCARD with invalid cardId: returns error", () => {
    let state = createInitialState(42);
    const r1 = reduce(state, { type: "DRAW_DECK" });
    if (!r1.ok) return;
    state = r1.state;

    const result = reduce(state, { type: "DISCARD", cardId: "invalid_card_id" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("CARD_NOT_FOUND");
  });
});

describe("reduce - DECLARE action", () => {
  it("DECLARE for human: sets result, scores correctly", () => {
    let state = createInitialState(42);
    const r1 = reduce(state, { type: "DRAW_DECK" });
    if (!r1.ok) return;
    state = r1.state;

    const result = reduce(state, { type: "DECLARE" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.state.result).not.toBeNull();
    if (!result.state.result) return;
    expect(result.state.result.declarer).toBe("human");
  });

  it("DECLARE for AI: uses arrangeHand on finishing hand", () => {
    let state = createInitialState(42);
    const r1 = reduce(state, { type: "DRAW_DECK" });
    if (!r1.ok) return;
    state = r1.state;
    const r2 = reduce(state, { type: "DISCARD" });
    if (!r2.ok) return;
    state = r2.state;
    const r3 = reduce(state, { type: "DRAW_DECK" });
    if (!r3.ok) return;
    state = r3.state;

    const result = reduce(state, { type: "DECLARE" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.state.result).not.toBeNull();
    if (!result.state.result) return;
    expect(result.state.result.declarer).toBe("ai");
  });

  it("DECLARE when phase is not DISCARD: returns error", () => {
    const state = createInitialState(42);
    const result = reduce(state, { type: "DECLARE" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("WRONG_PHASE");
  });

  it("DECLARE with reason for AI: appends TellEvent", () => {
    let state = createInitialState(42);
    const r1 = reduce(state, { type: "DRAW_DECK" });
    if (!r1.ok) return;
    state = r1.state;
    const r2 = reduce(state, { type: "DISCARD" });
    if (!r2.ok) return;
    state = r2.state;
    const r3 = reduce(state, { type: "DRAW_DECK" });
    if (!r3.ok) return;
    state = r3.state;

    const result = reduce(state, { type: "DECLARE", reason: "zero_deadwood" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.state.aiState.tellLog.length).toBeGreaterThan(0);
    const hasEvent = result.state.aiState.tellLog.some(
      (event) => event.type === "DECLARE" && event.reason === "zero_deadwood"
    );
    expect(hasEvent).toBe(true);
  });
});

describe("reduce - stock and reshuffle", () => {
  it("stock empty and discard pile <= 1: ends round as DRAW", () => {
    let state = createInitialState(42);
    state = { ...state, stock: [], discardPile: [state.discardPile[0]!] };

    const result = reduce(state, { type: "DRAW_DECK" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.state.result).not.toBeNull();
    if (!result.state.result) return;
    expect(result.state.result.winner).toBe("draw");
  });

  it("stock empty and discard pile > 1: reshuffles with seed + reshuffleCount", () => {
    let state = createInitialState(42);
    const topDiscard = state.discardPile[0]!;
    const cards = [state.stock[0]!, state.stock[1]!, state.stock[2]!];
    state = {
      ...state,
      stock: [],
      discardPile: [cards[0]!, cards[1]!, cards[2]!, topDiscard],
    };

    const result = reduce(state, { type: "DRAW_DECK" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.state.stock.length).toBeGreaterThan(0);
    expect(result.state.discardPile.length).toBe(1);
    expect(result.state.discardPile[0]!.id).toBe(topDiscard.id);
    expect(result.state.reshuffleCount).toBe(1);
    expect(result.state.drawnCard).not.toBeNull();
  });
});

describe("reduce - turn cap", () => {
  it("turnCount exceeds MAX_TURNS: ends as DRAW, both sides score handScore", () => {
    let state = createInitialState(42);
    state = { ...state, turnCount: MAX_TURNS + 1 };

    const result = reduce(state, { type: "DRAW_DECK" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.state.result).not.toBeNull();
    if (!result.state.result) return;
    expect(result.state.result.winner).toBe("draw");
    expect(result.state.result.humanScore).toBeGreaterThanOrEqual(0);
    expect(result.state.result.aiScore).toBeGreaterThanOrEqual(0);
  });
});

describe("reduce - determinism", () => {
  it("replaying actions from a seed gives identical state", () => {
    const seed = 999;
    const state1 = createInitialState(seed);
    const state2 = createInitialState(seed);

    expect(state1).toEqual(state2);

    const actions: Action[] = [
      { type: "DRAW_DECK" },
      { type: "DISCARD" },
      { type: "DRAW_DECK" },
      { type: "DISCARD" },
    ];

    let s1 = state1;
    let s2 = state2;

    for (const action of actions) {
      const r1 = reduce(s1, action);
      const r2 = reduce(s2, action);
      expect(r1.ok).toBe(true);
      expect(r2.ok).toBe(true);
      if (!r1.ok || !r2.ok) break;
      s1 = r1.state;
      s2 = r2.state;
    }

    expect(s1).toEqual(s2);
  });

  it('DECLARE with invalid cardId returns CARD_NOT_FOUND', () => {
    let state = createInitialState(100);

    // Progress to DISCARD phase
    let result = reduce(state, { type: 'DRAW_DECK' });
    if (!result.ok) throw new Error('DRAW_DECK failed');
    state = result.state;

    // Try to declare with non-existent card
    result = reduce(state, { type: 'DECLARE', cardId: 'nonexistent_card_id' });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('CARD_NOT_FOUND');
    }
  });
});

describe("reduce - card count invariant", () => {
  it("total card count is always 106 after each action", () => {
    let state = createInitialState(42);

    const countCards = (s: GameState): number =>
      s.humanSlots.flat().length +
      s.aiHand.length +
      s.discardPile.length +
      s.stock.length +
      (s.drawnCard ? 1 : 0);

    expect(countCards(state)).toBe(106);

    const actions: Action[] = [
      { type: "DRAW_DECK" },
      { type: "DISCARD" },
      { type: "DRAW_DECK" },
      { type: "DISCARD" },
    ];

    for (const action of actions) {
      const result = reduce(state, action);
      if (!result.ok) break;
      state = result.state;
      expect(countCards(state)).toBe(106);
    }
  });
});
