// ============================================================================
// Core Card and Deck Types
// ============================================================================

export type Suit = "hearts" | "diamonds" | "clubs" | "spades" | "joker";

export interface Card {
  readonly id: string; // e.g. "deck1_hearts_6", "deck2_joker_0"
  readonly deck: 1 | 2;
  readonly suit: Suit;
  readonly rank: number; // 0 for printed joker, 1-13 for A-K
  readonly points: number; // 10 for A,K,Q,J,10; face value for 2-9; 0 for jokers
  readonly isPrintedJoker: boolean;
  readonly isWildJoker: boolean;
}

// ============================================================================
// Meld Classification
// ============================================================================

export type MeldKind = "PURE_SEQUENCE" | "IMPURE_SEQUENCE" | "SET" | "INVALID";

export interface MeldClassification {
  readonly kind: MeldKind;
  readonly naturalCount: number;
  readonly jokerCount: number;
}

// ============================================================================
// Declaration
// ============================================================================

export type DeclarationReason =
  | "WRONG_SLOT_SIZES"
  | "INVALID_MELD"
  | "NO_PURE_SEQUENCE"
  | "NEED_SECOND_SEQUENCE";

export interface DeclarationFailure {
  readonly reason: DeclarationReason;
  readonly slotIndex?: number; // present when reason is INVALID_MELD
}

export interface DeclarationResult {
  readonly valid: boolean;
  readonly reasons?: readonly DeclarationFailure[];
}

// ============================================================================
// Partitioning and Deadwood
// ============================================================================

export interface Partition {
  readonly melds: readonly (readonly Card[])[];
  readonly deadwoodCards: readonly Card[];
  readonly deadwood: number;
}

// ============================================================================
// Auto-arrange
// ============================================================================

export interface ArrangedHand {
  readonly slots: readonly [
    readonly Card[],
    readonly Card[],
    readonly Card[],
    readonly Card[]
  ];
  readonly drawnCard?: Card; // present when input has 14 cards
}

// ============================================================================
// RNG
// ============================================================================

export interface Rng {
  next(): number; // returns [0, 1)
}

// ============================================================================
// Game State
// ============================================================================

export type Phase = "DRAW" | "DISCARD" | "GAME_OVER";
export type Player = "human" | "ai";

export interface GameState {
  readonly seed: number;
  readonly wildRank: number; // 1-13
  readonly reshuffleCount: number;
  readonly phase: Phase;
  readonly currentPlayer: Player;
  readonly turnCount: number;
  readonly stock: readonly Card[];
  readonly discardPile: readonly Card[];
  readonly humanSlots: readonly [
    readonly Card[],
    readonly Card[],
    readonly Card[],
    readonly Card[]
  ];
  readonly aiHand: readonly Card[];
  readonly drawnCard: Card | null;
  readonly humanDiscardedHistory: readonly string[]; // card IDs
  readonly humanPickedFromDiscardHistory: readonly string[]; // card IDs
  readonly aiState: {
    readonly tellLog: readonly TellEvent[];
  };
  readonly result: RoundResult | null;
}

export interface RoundResult {
  readonly declarer: Player;
  readonly winner: Player | "draw";
  readonly humanScore: number;
  readonly aiScore: number;
  readonly declarationResult: DeclarationResult | null;
}

// ============================================================================
// Actions
// ============================================================================

export type EngineErrorCode =
  | "WRONG_PHASE"
  | "WRONG_PLAYER"
  | "INVALID_POSITION"
  | "NO_DRAWN_CARD"
  | "STOCK_EMPTY"
  | "EMPTY_DISCARD_PILE"
  | "CARD_NOT_FOUND"
  | "INVALID_CARD_ID"
  | "GAME_OVER"
  | "UNKNOWN_ACTION";

export type Action =
  | { type: "DRAW_DECK"; reason?: string }
  | { type: "DRAW_DISCARD"; reason?: string }
  | { type: "SWAP"; positionA: CardPosition; positionB: CardPosition }
  | { type: "DISCARD"; cardId?: string; reason?: string }
  | { type: "DECLARE"; cardId?: string; reason?: string };

export type CardPosition =
  | "drawn"
  | { slot: 0 | 1 | 2 | 3; index: number };

export type ActionResult =
  | { readonly ok: true; readonly state: GameState }
  | { readonly ok: false; readonly error: EngineErrorCode };

// ============================================================================
// Pattern Primitives
// ============================================================================

export interface OutCounts {
  readonly cards: number; // distinct cards with at least one unseen copy
  readonly copies: number; // sum of unseen copies
}

export interface Triangle {
  readonly type: "triangle";
  readonly pair: readonly [Card, Card]; // open-ended consecutive same-suit
  readonly third: Card; // different suit, rank r or r+1
  readonly outs: readonly Card[]; // exactly 4 distinct cards
}

export interface OutsAnalysis {
  readonly openEndedPairs: readonly [Card, Card][]; // pairs also appear here if part of a triangle
  readonly edgePairs: readonly [Card, Card][];
  readonly triangles: readonly Triangle[];
}

// ============================================================================
// Tell Log
// ============================================================================

export type TellEventType = "PICK" | "DISCARD" | "DECLARE";

export interface TellEvent {
  readonly turn: number;
  readonly type: TellEventType;
  readonly cardId: string;
  readonly reason: string;
  readonly reasonVisible: boolean; // false = hidden from human UI unless reasoning toggle is on
}
