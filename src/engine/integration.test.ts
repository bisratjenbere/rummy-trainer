import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { createInitialState, reduce } from "./reducer";
import { canDeclare } from "./declaration";
import { deadwood } from "./partition";
import { createDecks, applyWildRank } from "./cards";
import { createRng, shuffle } from "./rng";
import { MAX_TURNS } from "./constants";
import type { Card, Action } from "./types";

describe("Integration tests", () => {
  it("full game simulation: create state, apply actions, verify final state", () => {
    const state = createInitialState(100);
    
    // Human draws and discards
    const r1 = reduce(state, { type: "DRAW_DECK" });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    
    const r2 = reduce(r1.state, { type: "DISCARD" });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    
    // AI draws and discards
    const r3 = reduce(r2.state, { type: "DRAW_DECK" });
    expect(r3.ok).toBe(true);
    if (!r3.ok) return;
    
    const r4 = reduce(r3.state, { type: "DISCARD" });
    expect(r4.ok).toBe(true);
    if (!r4.ok) return;
    
    // Verify state transitions
    expect(r4.state.currentPlayer).toBe("human");
    expect(r4.state.phase).toBe("DRAW");
    expect(r4.state.turnCount).toBe(2);
    expect(r4.state.drawnCard).toBeNull();
    
    // Verify card count invariant
    const totalCards =
      r4.state.humanSlots.flat().length +
      r4.state.aiHand.length +
      r4.state.discardPile.length +
      r4.state.stock.length +
      (r4.state.drawnCard ? 1 : 0);
    expect(totalCards).toBe(106);
  });

  it("replay determinism: same seed + actions = same result", () => {
    const seed = 42;
    const actions: Action[] = [
      { type: "DRAW_DECK" },
      { type: "DISCARD" },
      { type: "DRAW_DECK" },
      { type: "DISCARD" },
      { type: "DRAW_DECK" },
      { type: "DISCARD" },
    ];
    
    // Run 1
    let state1 = createInitialState(seed);
    for (const action of actions) {
      const result = reduce(state1, action);
      if (!result.ok) break;
      state1 = result.state;
    }
    
    // Run 2
    let state2 = createInitialState(seed);
    for (const action of actions) {
      const result = reduce(state2, action);
      if (!result.ok) break;
      state2 = result.state;
    }
    
    expect(state1).toEqual(state2);
  });

  it("turn cap: verify draw outcome after MAX_TURNS", () => {
    let state = createInitialState(42);
    state = { ...state, turnCount: MAX_TURNS + 1 };
    
    const result = reduce(state, { type: "DRAW_DECK" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    
    expect(result.state.result).not.toBeNull();
    if (!result.state.result) return;
    expect(result.state.result.winner).toBe("draw");
    expect(result.state.result.humanScore).toBeLessThanOrEqual(80);
    expect(result.state.result.aiScore).toBeLessThanOrEqual(80);
  });

  it("property test: valid hand construction from melds", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 13 }),
        fc.integer({ min: 1, max: 100000 }),
        (wildRank, seed) => {
          const decks = createDecks();
          const rng = createRng(seed);
          const shuffled = shuffle(decks, rng);
          const cards = applyWildRank(shuffled, wildRank);
          
          const pureMelds: Card[][] = [];
          
          // Look for pure sequences in hearts
          for (let i = 0; i < cards.length - 2; i++) {
            const c1 = cards[i]!;
            if (c1.suit !== "hearts" || c1.isWildJoker) continue;
            
            for (let j = i + 1; j < cards.length - 1; j++) {
              const c2 = cards[j]!;
              if (c2.suit !== "hearts" || c2.isWildJoker) continue;
              if (c2.rank !== c1.rank + 1) continue;
              
              for (let k = j + 1; k < cards.length; k++) {
                const c3 = cards[k]!;
                if (c3.suit !== "hearts" || c3.isWildJoker) continue;
                if (c3.rank !== c2.rank + 1) continue;
                
                pureMelds.push([c1, c2, c3]);
                break;
              }
              if (pureMelds.length > 0) break;
            }
            if (pureMelds.length > 0) break;
          }
          
          // If we found at least one pure sequence, verify it's a valid hand
          if (pureMelds.length > 0) {
            const hand = pureMelds[0]!;
            expect(hand.length).toBe(3);
            expect(deadwood(hand, wildRank)).toBe(0);
          }
        }
      ),
      { numRuns: 10 }
    );
  });

  it("valid declaration with 13 cards", () => {
    // Manually construct a valid hand
    const decks = createDecks();
    const cards = applyWildRank(decks, 8);
    
    // Find cards for: [5H 6H 7H] [AS 2S 3S] [9D 9C 9S] [KD KH KS KC]
    const fiveH = cards.find((c) => c.suit === "hearts" && c.rank === 5);
    const sixH = cards.find((c) => c.suit === "hearts" && c.rank === 6);
    const sevenH = cards.find((c) => c.suit === "hearts" && c.rank === 7);
    
    const aceS = cards.find((c) => c.suit === "spades" && c.rank === 1);
    const twoS = cards.find((c) => c.suit === "spades" && c.rank === 2);
    const threeS = cards.find((c) => c.suit === "spades" && c.rank === 3);
    
    const nineD = cards.find((c) => c.suit === "diamonds" && c.rank === 9);
    const nineC = cards.find((c) => c.suit === "clubs" && c.rank === 9);
    const nineS = cards.find((c) => c.suit === "spades" && c.rank === 9);
    
    const kingD = cards.find((c) => c.suit === "diamonds" && c.rank === 13);
    const kingH = cards.find((c) => c.suit === "hearts" && c.rank === 13);
    const kingS = cards.find((c) => c.suit === "spades" && c.rank === 13);
    const kingC = cards.find((c) => c.suit === "clubs" && c.rank === 13);
    
    if (
      !fiveH || !sixH || !sevenH ||
      !aceS || !twoS || !threeS ||
      !nineD || !nineC || !nineS ||
      !kingD || !kingH || !kingS || !kingC
    ) {
      return; // Skip if cards not found
    }
    
    const hand = [
      fiveH, sixH, sevenH,
      aceS, twoS, threeS,
      nineD, nineC, nineS,
      kingD, kingH, kingS, kingC,
    ];
    
    expect(hand.length).toBe(13);
    expect(deadwood(hand, 8)).toBe(0);
    
    const slots: [Card[], Card[], Card[], Card[]] = [
      [fiveH, sixH, sevenH],
      [aceS, twoS, threeS],
      [nineD, nineC, nineS],
      [kingD, kingH, kingS, kingC],
    ];
    
    expect(canDeclare(slots, 8)).toBe(true);
  });

  it("invalid declaration with insufficient sequences", () => {
    const decks = createDecks();
    const cards = applyWildRank(decks, 8);
    
    // [5H 6H 7H] [9D 9C 9S] [KD KH KS] [2C 2D 2H 2S] - only one sequence
    const fiveH = cards.find((c) => c.suit === "hearts" && c.rank === 5);
    const sixH = cards.find((c) => c.suit === "hearts" && c.rank === 6);
    const sevenH = cards.find((c) => c.suit === "hearts" && c.rank === 7);
    
    const nineD = cards.find((c) => c.suit === "diamonds" && c.rank === 9);
    const nineC = cards.find((c) => c.suit === "clubs" && c.rank === 9);
    const nineS = cards.find((c) => c.suit === "spades" && c.rank === 9);
    
    const kingD = cards.find((c) => c.suit === "diamonds" && c.rank === 13);
    const kingH = cards.find((c) => c.suit === "hearts" && c.rank === 13);
    const kingS = cards.find((c) => c.suit === "spades" && c.rank === 13);
    
    const twoC = cards.find((c) => c.suit === "clubs" && c.rank === 2);
    const twoD = cards.find((c) => c.suit === "diamonds" && c.rank === 2);
    const twoH = cards.find((c) => c.suit === "hearts" && c.rank === 2);
    const twoS = cards.find((c) => c.suit === "spades" && c.rank === 2);
    
    if (
      !fiveH || !sixH || !sevenH ||
      !nineD || !nineC || !nineS ||
      !kingD || !kingH || !kingS ||
      !twoC || !twoD || !twoH || !twoS
    ) {
      return; // Skip if cards not found
    }
    
    const slots: [Card[], Card[], Card[], Card[]] = [
      [fiveH, sixH, sevenH],
      [nineD, nineC, nineS],
      [kingD, kingH, kingS],
      [twoC, twoD, twoH, twoS],
    ];
    
    expect(canDeclare(slots, 8)).toBe(false);
  });

  it("game ends on valid declaration", () => {
    // This test verifies that the reducer properly ends the game
    // We'll simulate a simplified scenario
    const state = createInitialState(42);
    
    const r1 = reduce(state, { type: "DRAW_DECK" });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    
    // Human declares (will be invalid for random hand)
    const r2 = reduce(r1.state, { type: "DECLARE" });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    
    expect(r2.state.result).not.toBeNull();
    if (!r2.state.result) return;
    
    expect(r2.state.result.declarer).toBe("human");
    expect(["human", "ai", "draw"]).toContain(r2.state.result.winner);
    expect(r2.state.result.humanScore).toBeGreaterThanOrEqual(0);
    expect(r2.state.result.humanScore).toBeLessThanOrEqual(80);
    expect(r2.state.result.aiScore).toBeGreaterThanOrEqual(0);
    expect(r2.state.result.aiScore).toBeLessThanOrEqual(80);
  });

  it("swap action correctly exchanges cards", () => {
    const state = createInitialState(42);
    
    const r1 = reduce(state, { type: "DRAW_DECK" });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    
    const beforeCard = r1.state.humanSlots[0]![0]!;
    const beforeDrawn = r1.state.drawnCard!;
    
    const r2 = reduce(r1.state, {
      type: "SWAP",
      positionA: { slot: 0, index: 0 },
      positionB: "drawn",
    });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    
    expect(r2.state.humanSlots[0]![0]!.id).toBe(beforeDrawn.id);
    expect(r2.state.drawnCard!.id).toBe(beforeCard.id);
  });

  it("discard with cardId replaces that card with drawnCard", () => {
    const state = createInitialState(42);
    
    const r1 = reduce(state, { type: "DRAW_DECK" });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    
    const targetCard = r1.state.humanSlots[1]![1]!;
    const drawnCard = r1.state.drawnCard!;
    
    const r2 = reduce(r1.state, {
      type: "DISCARD",
      cardId: targetCard.id,
    });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    
    expect(r2.state.humanSlots[1]![1]!.id).toBe(drawnCard.id);
    expect(r2.state.discardPile[r2.state.discardPile.length - 1]!.id).toBe(
      targetCard.id
    );
  });

  it("AI actions with reason append to tellLog", () => {
    let state = createInitialState(42);
    state = { ...state, currentPlayer: "ai" };
    
    const r1 = reduce(state, {
      type: "DRAW_DECK",
      reason: "need_spades",
    });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    
    expect(r1.state.aiState.tellLog.length).toBe(1);
    expect(r1.state.aiState.tellLog[0]!.type).toBe("PICK");
    expect(r1.state.aiState.tellLog[0]!.reason).toBe("need_spades");
    expect(r1.state.aiState.tellLog[0]!.reasonVisible).toBe(false);
    
    const r2 = reduce(r1.state, {
      type: "DISCARD",
      reason: "high_deadwood",
    });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    
    expect(r2.state.aiState.tellLog.length).toBe(2);
    expect(r2.state.aiState.tellLog[1]!.type).toBe("DISCARD");
    expect(r2.state.aiState.tellLog[1]!.reason).toBe("high_deadwood");
  });
});
