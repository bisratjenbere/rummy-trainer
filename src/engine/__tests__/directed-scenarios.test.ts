import { describe, it, expect } from "vitest";
import { reduce, createInitialState } from "../reducer";
import { makeState, makeCardsWithWildRank } from "./helpers/make-state";
import { handScore } from "../partition";
import { MAX_TURNS } from "../constants";
import type { Card } from "../types";

describe("Directed Scenarios (Task 0b)", () => {
  describe("Empty stock scenarios", () => {
    it("empty stock + 1-card discard pile -> DRAW ends game", () => {
      const cards = makeCardsWithWildRank(8);

      const state = makeState({
        stock: [],
        discardPile: [cards[0]!],
        aiHand: Array.from({ length: 13 }, (_, i) => cards[i + 1]!),
        humanSlots: [
          [cards[80]!, cards[81]!, cards[82]!],
          [cards[83]!, cards[84]!, cards[85]!],
          [cards[86]!, cards[87]!, cards[88]!],
          [cards[89]!, cards[90]!, cards[91]!, cards[92]!],
        ],
        phase: "DRAW",
        currentPlayer: "human",
      });

      const result = reduce(state, { type: "DRAW_DECK" });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.state.result).not.toBeNull();
        expect(result.state.result!.winner).toBe("draw");
      }
    });

    it("empty stock + 3-card discard pile -> reshuffle with seed + reshuffleCount", () => {
      const cards = makeCardsWithWildRank(8);

      const discardPile = [cards[0]!, cards[1]!, cards[2]!];

      const state = makeState({
        stock: [],
        discardPile,
        seed: 100,
        reshuffleCount: 0,
        aiHand: Array.from({ length: 13 }, (_, i) => cards[i + 3]!),
        humanSlots: [
          [cards[80]!, cards[81]!, cards[82]!],
          [cards[83]!, cards[84]!, cards[85]!],
          [cards[86]!, cards[87]!, cards[88]!],
          [cards[89]!, cards[90]!, cards[91]!, cards[92]!],
        ],
        phase: "DRAW",
        currentPlayer: "human",
      });

      const result = reduce(state, { type: "DRAW_DECK" });
      expect(result.ok).toBe(true);
      if (result.ok) {
        // Should have drawn from reshuffled stock
        expect(result.state.stock.length).toBeLessThan(3);
        expect(result.state.reshuffleCount).toBe(1);
        expect(result.state.drawnCard).not.toBeNull();
      }
    });
  });

  describe("Turn cap scenario", () => {
    it("turnCount > MAX_TURNS -> DRAW ends with handScore both sides", () => {
      const cards = makeCardsWithWildRank(8);

      const humanHand: readonly [
        readonly Card[],
        readonly Card[],
        readonly Card[],
        readonly Card[]
      ] = [
          [cards[0]!, cards[1]!, cards[2]!],
          [cards[3]!, cards[4]!, cards[5]!],
          [cards[6]!, cards[7]!, cards[8]!],
          [cards[9]!, cards[10]!, cards[11]!, cards[12]!],
        ];

      const state = makeState({
        turnCount: MAX_TURNS + 1,
        humanSlots: humanHand,
        aiHand: Array.from({ length: 13 }, (_, i) => cards[i + 20]!),
        stock: [cards[80]!],
        discardPile: [cards[81]!],
        phase: "DRAW",
        currentPlayer: "human",
      });

      const result = reduce(state, { type: "DRAW_DECK" });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.state.result).not.toBeNull();
        expect(result.state.result!.winner).toBe("draw");
        expect(result.state.result!.humanScore).toBe(handScore(humanHand.flat(), state.wildRank));
        expect(result.state.result!.aiScore).toBe(handScore(state.aiHand, state.wildRank));
      }
    });
  });

  describe("TellEvent only for AI-seat actions with reason", () => {
    it("AI DRAW_DECK without reason: no TellEvent", () => {
      const state = createInitialState(100);
      const aiState = {
        ...state,
        currentPlayer: "ai" as const,
      };

      const result = reduce(aiState, { type: "DRAW_DECK" });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.state.aiState.tellLog).toHaveLength(0);
      }
    });

    it("AI DRAW_DECK with reason: TellEvent appended", () => {
      const state = createInitialState(100);
      const aiState = {
        ...state,
        currentPlayer: "ai" as const,
      };

      const result = reduce(aiState, { type: "DRAW_DECK", reason: "TEST_REASON" });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.state.aiState.tellLog).toHaveLength(1);
        expect(result.state.aiState.tellLog[0]?.reason).toBe("TEST_REASON");
      }
    });

    it("Human DRAW_DECK: no TellEvent regardless of reason", () => {
      const state = createInitialState(100);

      const result = reduce(state, { type: "DRAW_DECK", reason: "SHOULD_NOT_APPEAR" });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.state.aiState.tellLog).toHaveLength(0);
      }
    });

    it("AI DRAW_DISCARD with reason: TellEvent appended", () => {
      const state = createInitialState(100);
      const aiState = {
        ...state,
        currentPlayer: "ai" as const,
      };

      const result = reduce(aiState, { type: "DRAW_DISCARD", reason: "PICKUP" });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.state.aiState.tellLog).toHaveLength(1);
        expect(result.state.aiState.tellLog[0]?.type).toBe("PICK");
      }
    });

    it("AI DISCARD with reason: TellEvent appended", () => {
      let state = createInitialState(100);
      state = {
        ...state,
        currentPlayer: "ai" as const,
      };

      // Draw first
      const drawResult = reduce(state, { type: "DRAW_DECK" });
      expect(drawResult.ok).toBe(true);
      if (!drawResult.ok) return;
      state = drawResult.state;

      const result = reduce(state, { type: "DISCARD", cardId: state.aiHand[0]!.id, reason: "MIN_DEADWOOD" });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.state.aiState.tellLog).toHaveLength(1);
        expect(result.state.aiState.tellLog[0]?.type).toBe("DISCARD");
        expect(result.state.aiState.tellLog[0]?.reason).toBe("MIN_DEADWOOD");
      }
    });

    it("AI DECLARE with reason: TellEvent appended", () => {
      const cards = makeCardsWithWildRank(8);

      // Simple AI hand for declare (doesn't need to be valid for this test)
      const state = makeState({
        aiHand: Array.from({ length: 13 }, (_, i) => cards[i]!),
        drawnCard: cards[20]!,
        humanSlots: [
          [cards[80]!, cards[81]!, cards[82]!],
          [cards[83]!, cards[84]!, cards[85]!],
          [cards[86]!, cards[87]!, cards[88]!],
          [cards[89]!, cards[90]!, cards[91]!, cards[92]!],
        ],
        phase: "DISCARD",
        currentPlayer: "ai",
      });

      const result = reduce(state, { type: "DECLARE", cardId: cards[20]!.id, reason: "WINS_NOW" });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.state.aiState.tellLog).toHaveLength(1);
        expect(result.state.aiState.tellLog[0]?.type).toBe("DECLARE");
        expect(result.state.aiState.tellLog[0]?.reason).toBe("WINS_NOW");
      }
    });
  });
});
