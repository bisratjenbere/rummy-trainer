import { describe, it, expect } from "vitest";
import type {
  Card,
  Suit,
  MeldKind,
  MeldClassification,
  DeclarationReason,
  DeclarationFailure,
  DeclarationResult,
  Partition,
  ArrangedHand,
  Rng,
  Phase,
  Player,
  GameState,
  RoundResult,
  EngineErrorCode,
  Action,
  CardPosition,
  ActionResult,
  OutCounts,
  Triangle,
  OutsAnalysis,
  TellEventType,
  TellEvent,
} from "./types";

describe("types", () => {
  it("Card type compiles correctly", () => {
    const card: Card = {
      id: "deck1_hearts_6",
      deck: 1,
      suit: "hearts",
      rank: 6,
      points: 6,
      isPrintedJoker: false,
      isWildJoker: false,
    };
    expect(card.id).toBe("deck1_hearts_6");
  });

  it("Suit type allows valid suits", () => {
    const suits: Suit[] = ["hearts", "diamonds", "clubs", "spades", "joker"];
    expect(suits).toHaveLength(5);
  });

  it("MeldKind type allows valid kinds", () => {
    const kinds: MeldKind[] = [
      "PURE_SEQUENCE",
      "IMPURE_SEQUENCE",
      "SET",
      "INVALID",
    ];
    expect(kinds).toHaveLength(4);
  });

  it("MeldClassification type compiles correctly", () => {
    const classification: MeldClassification = {
      kind: "PURE_SEQUENCE",
      naturalCount: 3,
      jokerCount: 0,
    };
    expect(classification.kind).toBe("PURE_SEQUENCE");
  });

  it("DeclarationReason type allows valid reasons", () => {
    const reasons: DeclarationReason[] = [
      "WRONG_SLOT_SIZES",
      "INVALID_MELD",
      "NO_PURE_SEQUENCE",
      "NEED_SECOND_SEQUENCE",
    ];
    expect(reasons).toHaveLength(4);
  });

  it("DeclarationFailure type compiles correctly", () => {
    const failure: DeclarationFailure = {
      reason: "INVALID_MELD",
      slotIndex: 2,
    };
    expect(failure.reason).toBe("INVALID_MELD");
  });

  it("DeclarationResult type compiles correctly for valid", () => {
    const result: DeclarationResult = {
      valid: true,
    };
    expect(result.valid).toBe(true);
  });

  it("DeclarationResult type compiles correctly for invalid", () => {
    const result: DeclarationResult = {
      valid: false,
      reasons: [{ reason: "NO_PURE_SEQUENCE" }],
    };
    expect(result.valid).toBe(false);
  });

  it("Partition type compiles correctly", () => {
    const card: Card = {
      id: "deck1_hearts_5",
      deck: 1,
      suit: "hearts",
      rank: 5,
      points: 5,
      isPrintedJoker: false,
      isWildJoker: false,
    };
    const partition: Partition = {
      melds: [[card]],
      deadwoodCards: [],
      deadwood: 0,
    };
    expect(partition.deadwood).toBe(0);
  });

  it("ArrangedHand type compiles correctly", () => {
    const arranged: ArrangedHand = {
      slots: [[], [], [], []],
    };
    expect(arranged.slots).toHaveLength(4);
  });

  it("Rng type compiles correctly", () => {
    const rng: Rng = {
      next: () => 0.5,
    };
    expect(rng.next()).toBe(0.5);
  });

  it("Phase type allows valid phases", () => {
    const phases: Phase[] = ["DRAW", "DISCARD", "GAME_OVER"];
    expect(phases).toHaveLength(3);
  });

  it("Player type allows valid players", () => {
    const players: Player[] = ["human", "ai"];
    expect(players).toHaveLength(2);
  });

  it("GameState type compiles correctly", () => {
    const state: GameState = {
      seed: 12345,
      wildRank: 7,
      reshuffleCount: 0,
      phase: "DRAW",
      currentPlayer: "human",
      turnCount: 1,
      stock: [],
      discardPile: [],
      humanSlots: [[], [], [], []],
      aiHand: [],
      drawnCard: null,
      humanDiscardedHistory: [],
      humanPickedFromDiscardHistory: [],
      aiDiscardedHistory: [],
      aiPickedFromDiscardHistory: [],
      aiState: { tellLog: [] },
      result: null,
    };
    expect(state.seed).toBe(12345);
  });

  it("RoundResult type compiles correctly", () => {
    const result: RoundResult = {
      declarer: "human",
      winner: "human",
      humanScore: 0,
      aiScore: 45,
      declarationResult: null,
    };
    expect(result.winner).toBe("human");
  });

  it("EngineErrorCode type allows valid error codes", () => {
    const errors: EngineErrorCode[] = [
      "WRONG_PHASE",
      "WRONG_PLAYER",
      "INVALID_POSITION",
      "NO_DRAWN_CARD",
      "STOCK_EMPTY",
      "INVALID_CARD_ID",
    ];
    expect(errors).toHaveLength(6);
  });

  it("Action type compiles correctly for DRAW_DECK", () => {
    const action: Action = { type: "DRAW_DECK", reason: "need card" };
    expect(action.type).toBe("DRAW_DECK");
  });

  it("Action type compiles correctly for DISCARD", () => {
    const action: Action = {
      type: "DISCARD",
      cardId: "deck1_hearts_5",
      reason: "deadwood",
    };
    expect(action.type).toBe("DISCARD");
  });

  it("CardPosition type compiles correctly for drawnCard", () => {
    const pos: CardPosition = "drawn";
    expect(pos).toBe("drawn");
  });

  it("CardPosition type compiles correctly for slot", () => {
    const pos: CardPosition = { slot: 2, index: 1 };
    expect(pos.slot).toBe(2);
  });

  it("ActionResult type compiles correctly for success", () => {
    const state: GameState = {
      seed: 12345,
      wildRank: 7,
      reshuffleCount: 0,
      phase: "DRAW",
      currentPlayer: "human",
      turnCount: 1,
      stock: [],
      discardPile: [],
      humanSlots: [[], [], [], []],
      aiHand: [],
      drawnCard: null,
      humanDiscardedHistory: [],
      humanPickedFromDiscardHistory: [],
      aiDiscardedHistory: [],
      aiPickedFromDiscardHistory: [],
      aiState: { tellLog: [] },
      result: null,
    };
    const result: ActionResult = { ok: true, state };
    expect(result.ok).toBe(true);
  });

  it("ActionResult type compiles correctly for failure", () => {
    const result: ActionResult = { ok: false, error: "WRONG_PHASE" };
    expect(result.ok).toBe(false);
  });

  it("OutCounts type compiles correctly", () => {
    const counts: OutCounts = { cards: 3, copies: 5 };
    expect(counts.cards).toBe(3);
  });

  it("Triangle type compiles correctly", () => {
    const card1: Card = {
      id: "deck1_hearts_5",
      deck: 1,
      suit: "hearts",
      rank: 5,
      points: 5,
      isPrintedJoker: false,
      isWildJoker: false,
    };
    const card2: Card = {
      id: "deck1_hearts_6",
      deck: 1,
      suit: "hearts",
      rank: 6,
      points: 6,
      isPrintedJoker: false,
      isWildJoker: false,
    };
    const card3: Card = {
      id: "deck1_spades_5",
      deck: 1,
      suit: "spades",
      rank: 5,
      points: 5,
      isPrintedJoker: false,
      isWildJoker: false,
    };
    const triangle: Triangle = {
      type: "triangle",
      pair: [card1, card2],
      third: card3,
      outs: [card1, card2, card3],
    };
    expect(triangle.type).toBe("triangle");
  });

  it("OutsAnalysis type compiles correctly", () => {
    const analysis: OutsAnalysis = {
      openEndedPairs: [],
      edgePairs: [],
      triangles: [],
    };
    expect(analysis.triangles).toHaveLength(0);
  });

  it("TellEventType type allows valid types", () => {
    const types: TellEventType[] = ["PICK", "DISCARD", "DECLARE"];
    expect(types).toHaveLength(3);
  });

  it("TellEvent type compiles correctly", () => {
    const event: TellEvent = {
      turn: 5,
      type: "DISCARD",
      cardId: "deck1_hearts_9",
      reason: "reducing deadwood",
      reasonVisible: false,
    };
    expect(event.turn).toBe(5);
  });
});
