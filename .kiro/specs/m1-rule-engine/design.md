# Design Document: M1 Headless Rule Engine

## Overview

Pure TypeScript implementation of 13-Card Rummy (3+3+3+4) rules. No React, no Next.js, no Math.random. Deterministic and seeded for reproducibility. All type definitions and function signatures are fixed for later milestones.

**Source of truth:** `.kiro/steering/rummy-rules.md`

## TypeScript Types

```typescript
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
  readonly humanDiscardedHistory: readonly Card[];
  readonly humanPickedFromDiscardHistory: readonly Card[];
  readonly aiDiscardedHistory: readonly Card[];
  readonly aiPickedFromDiscardHistory: readonly Card[];
  readonly aiState: {
    readonly tellLog: readonly TellEvent[];
  };
  readonly result: RoundResult | null;
}

export interface RoundResult {
  readonly declarer?: Player;
  readonly winner: Player | "draw";
  readonly humanScore: number;
  readonly aiScore: number;
  readonly declarationResult?: DeclarationResult;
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
  | { type: "DECLARE"; cardId?: string; reason?: string }
  | { type: "AUTO_ARRANGE" };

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
```

## Public API Signatures

```typescript
// ============================================================================
// Cards and Decks (Requirement 1)
// ============================================================================

/**
 * Creates 106 cards: two 52-card decks plus one printed joker per deck.
 * All cards have isWildJoker: false initially.
 */
export function createDecks(): readonly Card[];

/**
 * Returns a new card array with isWildJoker flags set for every non-printed
 * card whose rank equals wildRank. Points are recalculated from each card's
 * base rank: 0 for wild jokers, otherwise standard points. Calling applyWildRank
 * multiple times correctly restores points (e.g., applyWildRank(applyWildRank(c,7),9)
 * restores points of 7s).
 * Throws RangeError if wildRank is not 1-13.
 */
export function applyWildRank(
  cards: readonly Card[],
  wildRank: number
): readonly Card[];

// ============================================================================
// Deterministic RNG (Requirement 2)
// ============================================================================

/**
 * Creates a seeded PRNG. Same seed produces identical sequences.
 */
export function createRng(seed: number): Rng;

/**
 * Returns a new shuffled array using the given RNG. Input is unchanged.
 * Same seed + same input = same output.
 */
export function shuffle<T>(items: readonly T[], rng: Rng): readonly T[];

// ============================================================================
// Meld Validation (Requirements 3-6)
// ============================================================================

/**
 * Returns true if cards form a pure sequence:
 * 3 or 4 same-suit natural cards, strictly consecutive ranks, no jokers.
 * Tries all natural/joker assignments of wild-rank cards internally (max 16),
 * accepting only assignments where all wild-rank cards play naturally.
 */
export function isPureSequence(
  cards: readonly Card[],
  wildRank: number
): boolean;

/**
 * Returns true if cards form an impure sequence:
 * at least one joker substitutes, non-jokers share suit, fit span <= size.
 * Returns false if the group is a valid pure sequence.
 * Tries all natural/joker assignments of wild-rank cards internally (max 16).
 */
export function isImpureSequence(
  cards: readonly Card[],
  wildRank: number
): boolean;

/**
 * Returns true if cards form a set:
 * 3 or 4 cards, non-jokers share rank and have distinct suits.
 * Tries all natural/joker assignments of wild-rank cards internally (max 16).
 */
export function isSet(cards: readonly Card[], wildRank: number): boolean;

/**
 * Classifies a meld. Calls isPureSequence, isImpureSequence, isSet (each tries
 * wild-rank assignments internally). Applies player-favoured precedence:
 * PURE_SEQUENCE > IMPURE_SEQUENCE > SET > INVALID.
 * Returns naturalCount and jokerCount from the assignment that produced the kind,
 * preferring assignments with more naturals.
 */
export function classifyMeld(
  cards: readonly Card[],
  wildRank: number
): MeldClassification;

// ============================================================================
// Declaration (Requirement 7)
// ============================================================================

/**
 * Validates a 3+3+3+4 declaration. Returns { valid: true } or
 * { valid: false, reasons: [...] }. If sizes are wrong, returns only
 * WRONG_SLOT_SIZES. Otherwise returns all applicable reasons.
 */
export function evaluateDeclaration(
  slots: readonly [
    readonly Card[],
    readonly Card[],
    readonly Card[],
    readonly Card[]
  ],
  wildRank: number
): DeclarationResult;

/**
 * Returns evaluateDeclaration(...).valid.
 */
export function canDeclare(
  slots: readonly [
    readonly Card[],
    readonly Card[],
    readonly Card[],
    readonly Card[]
  ],
  wildRank: number
): boolean;

// ============================================================================
// Deadwood and Partitioning (Requirement 8)
// ============================================================================

/**
 * Finds the optimal partition of 13 or 14 cards into countable melds and
 * deadwood. Melds must include at least one pure sequence; sets/impure
 * sequences count only if at least 2 sequences exist. Sorts cards by id on entry
 * (using compareCardIds from utils). Breaks equal-deadwood ties by lexicographically
 * smallest meld-id list. If no countable partition exists, returns empty melds
 * and deadwood = total points.
 */
export function bestPartition(
  cards: readonly Card[],
  wildRank: number
): Partition;

/**
 * Returns the minimum deadwood (uncapped). Same as bestPartition(...).deadwood.
 */
export function deadwood(cards: readonly Card[], wildRank: number): number;

/**
 * Returns min(80, deadwood(cards, wildRank)).
 */
export function handScore(cards: readonly Card[], wildRank: number): number;

/**
 * Returns the card whose removal from a 14-card hand leaves the lowest
 * deadwood, plus the resulting partition and remaining 13 cards.
 * Sorts cards by id on entry (using compareCardIds from utils). Reuses one meld
 * enumeration and one memo across all 14 candidates by pre-setting the candidate's
 * bit in usedMask and excluding it from deadwood. If no countable partition exists,
 * deadwood = total points minus candidate's points. Ties: higher points first, then
 * lower card id.
 */
export function bestDiscard(
  cards: readonly Card[],
  wildRank: number
): {
  readonly card: Card;
  readonly deadwood: number;
  readonly partition: Partition;
  readonly rest: readonly Card[];
};

// ============================================================================
// Round Scoring (Requirement 9)
// ============================================================================

/**
 * Scores a completed round. Valid declaration: declarer 0, opponent handScore.
 * Invalid: declarer 80, opponent 0. Returns declarer-aware scores.
 */
export function scoreRound(
  declarer: Player,
  declarerHand: readonly Card[],
  opponentHand: readonly Card[],
  wildRank: number,
  declarationResult: DeclarationResult
): RoundResult;

// ============================================================================
// Auto-arrange (Requirement 10)
// ============================================================================

/**
 * Arranges 13 or 14 cards into [3,3,3,4] slots using the best partition.
 * Sorts cards by id on entry (using compareCardIds from utils). For 14 cards,
 * bestDiscard becomes drawnCard. Slot assignment: 4-melds to slot 3, 3-melds to
 * slots 0-2, remaining filled with deadwood deterministically. For two 4-melds,
 * drop a card that keeps the meld valid and of the same kind (end card for sequences,
 * any for sets). Note: declarable hands have exactly one 4-meld.
 * Uses deterministic tie-breaking for equal-deadwood partitions.
 */
export function arrangeHand(
  cards: readonly Card[],
  wildRank: number
): ArrangedHand;

// ============================================================================
// Reducer (Requirement 11)
// ============================================================================

/**
 * Creates initial game state. Shuffle with createRng(seed), then
 * wildRank = 1 + floor(rng.next() * 13) from same rng (unless provided in options).
 * Deals 13 cards to humanSlots (sizes [3,3,3,4]), 13 to aiHand (flat),
 * 1 to discard pile (stock has 79 remaining). Sets phase: DRAW,
 * turnCount: 1, currentPlayer: human.
 */
export function createInitialState(
  seed: number,
  options?: { wildRank?: number }
): GameState;

/**
 * Pure reducer. Returns { ok: true, state } or { ok: false, error: EngineErrorCode }.
 * Never throws. Illegal actions leave state unchanged. DRAW_* applies to
 * currentPlayer. turnCount increments after the AI discards.
 * DISCARD { cardId? } works for both seats: if cardId names a hand card (not drawnCard),
 * that card is discarded and drawnCard takes its place.
 * DECLARE: finishing hand = (hand + drawnCard) minus finishing card. Human: apply
 * DISCARD replacement rule to slots, evaluate slots as arranged. AI: evaluate
 * arrangeHand(finishing hand).slots.
 * Actions with reason?: string append a TellEvent to aiTellLog only for AI-seat actions.
 * Stock empty and discard pile ≤ 1 card ends round as DRAW.
 */
export function reduce(state: GameState, action: Action): ActionResult;

// ============================================================================
// Pattern Primitives (Requirement 12)
// ============================================================================

/**
 * Returns the deck-1 copy of distinct cards that complete a pure 3-run from
 * a same-suit consecutive pair. Ace counts as 1 or 14.
 * Example: (5H, 6H) -> [deck1_hearts_4, deck1_hearts_7];
 * (AH, 2H) -> [deck1_hearts_3]; (KH, AH) -> [deck1_hearts_12].
 */
export function sequenceOuts(
  cardA: Card,
  cardB: Card
): readonly Card[];

/**
 * Analyzes a hand for drawing opportunities: open-ended pairs, edge pairs,
 * and triangles. Ignores printed jokers and wild-rank cards. Pairs that are
 * part of a triangle also appear in openEndedPairs. Matches cards by suit+rank.
 * Returns structured out information.
 */
export function countOuts(
  hand: readonly Card[],
  wildRank: number
): OutsAnalysis;

/**
 * Counts live outs. Returns { cards, copies } where copies = sum over outs
 * of max(0, 2 - visibleCopies) and cards = distinct outs with at least one
 * unseen copy. Visible = visibleCards array. Matches cards by suit+rank.
 */
export function liveOuts(
  outs: readonly Card[],
  visibleCards: readonly Card[]
): OutCounts;

/**
 * Returns true if cards share suit and rank distance <= maxDistance.
 * Ace counts as 1 or 14 (smaller distance). Distance 0 (identical card) counts.
 * Jokers are never near anything.
 */
export function isNearSameSuit(
  a: Card,
  b: Card,
  maxDistance: number
): boolean;

/**
 * Returns true if cards have equal rank and different suits (not joker suit).
 */
export function isSameRankOtherSuit(a: Card, b: Card): boolean;
```

## Meld Enumeration and Bitmask Search (Requirement 15)

### Strategy

To achieve <50ms `bestPartition` on 14 cards and <100ms `bestDiscard`:

1. **Enumerate all valid melds once** (3-card and 4-card) from the input hand.
2. Represent each meld as a **bitmask** (bit i = 1 if card index i is in the meld).
3. **Search by iterating card indices**: for the lowest unused card, either leave it as deadwood or take a disjoint meld containing it as its lowest bit.
4. **Memoize** on `(usedMask, hasPure, min(sequenceCount, 2), hasSet)` to avoid recomputing identical subproblems.
5. **bestDiscard reuses one meld enumeration** of the 14 cards. For each candidate discard, filter melds to those not containing that card and run the search.

### Implementation Outline

```typescript
// Pseudo-code for bestPartition with correct pruning and memoization

function bestPartition(cards: Card[], wildRank: number): Partition {
  const n = cards.length; // 13 or 14

  // Step 1: Enumerate all valid melds and their bitmasks
  const melds: Array<{
    cards: Card[];
    mask: number;
    kind: MeldKind;
    lowestBit: number;
  }> = [];

  for (let size = 3; size <= 4; size++) {
    for (const combo of combinations(cards, size)) {
      const classification = classifyMeld(combo, wildRank);
      if (classification.kind !== "INVALID") {
        const mask = computeMask(combo, cards); // bit i = 1 if cards[i] in combo
        const lowestBit = mask & -mask; // isolate lowest set bit
        melds.push({ cards: combo, mask, kind: classification.kind, lowestBit });
      }
    }
  }

  // Memoization map
  const memo = new Map<string, { dw: number; melds: Card[][] }>();

  // Step 1: Sort cards by id first
  const sortedCards = [...cards].sort(compareCardIds);

  function memoKey(
    cardIndex: number,
    usedMask: number,
    hasPure: boolean,
    seqCount: number,
    hasSet: boolean
  ): number {
    // Pack into integer: cardIndex (5 bits), usedMask (14 bits), flags (3 bits)
    return (
      (cardIndex << 17) |
      (usedMask << 3) |
      ((hasPure ? 1 : 0) << 2) |
      ((Math.min(seqCount, 2)) << 1) |
      (hasSet ? 1 : 0)
    );
  }

  // Step 2: Enumerate melds from sorted array

  // Step 3: Search by card index using sorted array
  function search(
    cardIndex: number,
    usedMask: number,
    hasPure: boolean,
    sequenceCount: number,
    hasSet: boolean
  ): { dw: number; melds: Card[][] } {
    // Find next unused card
    while (cardIndex < n && (usedMask & (1 << cardIndex)) !== 0) {
      cardIndex++;
    }

    // Base case: all cards used or no more cards
    if (cardIndex === n) {
      // Check countability
      if (!hasPure || (hasSet && sequenceCount < 2)) {
        return { dw: Infinity, melds: [] };
      }

      const dw = sumPointsNotInMask(sortedCards, usedMask);
      return { dw, melds: [] };
    }

    // Check memo
    const key = memoKey(cardIndex, usedMask, hasPure, sequenceCount, hasSet);
    if (memo.has(key)) {
      return memo.get(key)!;
    }

    // Option 1: leave card as deadwood
    let best = search(cardIndex + 1, usedMask, hasPure, sequenceCount, hasSet);

    // Option 2: take a meld containing this card as its lowest bit
    for (const meld of melds) {
      if (meld.lowestBit === 1 << cardIndex && (usedMask & meld.mask) === 0) {
        const newPure = hasPure || meld.kind === "PURE_SEQUENCE";
        const newSeqCount =
          sequenceCount +
          (meld.kind === "PURE_SEQUENCE" || meld.kind === "IMPURE_SEQUENCE" ? 1 : 0);
        const newHasSet = hasSet || meld.kind === "SET";

        const result = search(
          cardIndex + 1,
          usedMask | meld.mask,
          newPure,
          newSeqCount,
          newHasSet
        );

        // Break ties by lexicographically smallest meld-id list
        if (
          result.dw < best.dw ||
          (result.dw === best.dw &&
            compareMeldIdsLexicographically([meld.cards, ...result.melds], best.melds) < 0)
        ) {
          best = { dw: result.dw, melds: [meld.cards, ...result.melds] };
        }
      }
    }

    memo.set(key, best);
    return best;
  }

  const result = search(0, 0, false, 0, false);

  // Handle uncountable case at root
  if (result.dw === Infinity) {
    return {
      melds: [],
      deadwoodCards: sortedCards,
      deadwood: sumPoints(sortedCards),
    };
  }

  // Build deadwood cards from sorted array
  const usedCards = new Set(result.melds.flat().map((c) => c.id));
  const deadwoodCards = sortedCards.filter((c) => !usedCards.has(c.id));

  return {
    melds: result.melds,
    deadwoodCards,
    deadwood: result.dw,
  };
}

// bestDiscard reuses meld enumeration and memo
function bestDiscard(
  cards: Card[],
  wildRank: number
): { card: Card; deadwood: number; partition: Partition; rest: Card[] } {
  const n = 14;
  
  // Sort cards by id first
  const sortedCards = [...cards].sort(compareCardIds);

  // Enumerate all valid melds once with 14-bit indexing from sorted array
  const allMelds = enumerateMelds(sortedCards, wildRank);

  // Shared memo across all candidates (packed integer keys)
  const memo = new Map<number, { dw: number; melds: Card[][] }>();

  let bestCard = sortedCards[0];
  let bestDW = Infinity;
  let bestPartition: Partition | null = null;

  for (let i = 0; i < n; i++) {
    const candidate = sortedCards[i];
    const candidateMask = 1 << i;

    // Filter melds that don't contain this candidate
    const filteredMelds = allMelds.filter((m) => (m.mask & candidateMask) === 0);

    // Run search with candidate bit pre-set in usedMask, excluded from deadwood
    const result = searchWithPresetMask(
      sortedCards,
      filteredMelds,
      candidateMask,
      candidate.points,
      wildRank,
      memo
    );

    // Handle uncountable case: deadwood = total minus candidate points
    const dw = result.deadwood === Infinity
      ? sumPoints(sortedCards) - candidate.points
      : result.deadwood;

    if (
      dw < bestDW ||
      (dw === bestDW &&
        (candidate.points > bestCard.points ||
          (candidate.points === bestCard.points && compareCardIds(candidate, bestCard) < 0)))
    ) {
      bestDW = dw;
      bestCard = candidate;
      bestPartition = result.partition;
    }
  }

  return {
    card: bestCard,
    deadwood: bestDW,
    partition: bestPartition!,
    rest: sortedCards.filter((c) => c.id !== bestCard.id),
  };
}
```

**Why this is fast:**

- **Enumeration is O(C(14,3) + C(14,4)) = 1365 melds max**, typically ~50-150 valid melds.
- **Sorting first** ensures deterministic ordering and consistent indexing.
- **Iterating by card index** ensures each card is considered exactly once per state.
- **Memoization with packed integer keys** collapses exponential branches: memo key includes cardIndex to handle skipped cards correctly (skipped cards don't set bits in usedMask, so cardIndex is essential).
- **lowestBit optimization** skips melds that don't contain the current card as the lowest index.
- **bestDiscard** enumerates once from sorted array, shares one memo across all 14 candidates, and pre-sets each candidate's bit in usedMask.

## Module Structure

```
src/engine/
  constants.ts           # SLOT_SIZES, DECK_COUNT, etc.
  types.ts               # All TypeScript types
  cards.ts               # createDecks, applyWildRank
  rng.ts                 # createRng, shuffle
  meld-validators.ts     # isPureSequence, isImpureSequence, isSet
  classify.ts            # classifyMeld
  declaration.ts         # evaluateDeclaration, canDeclare
  partition.ts           # bestPartition, deadwood, handScore, bestDiscard
  arrange.ts             # arrangeHand
  scoring.ts             # scoreRound
  reducer.ts             # createInitialState, reduce
  proximity.ts           # isNearSameSuit, isSameRankOtherSuit
  outs.ts                # sequenceOuts, liveOuts
  utils.ts               # internal helpers (combinations, sumPoints, compareCardIds, etc.)
  __fixtures__/
    melds.json           # Fixture table from rummy-rules.md section 2.6
    declarations.json    # Fixture table from rummy-rules.md section 3
  README.md              # API summary with examples
```

## Test Strategy

### Example-based tests

- One test file per module (e.g. `cards.test.ts`, `meld-validators.test.ts`).
- Load fixtures from `__fixtures__/*.json` and assert exact matches.
- Test all acceptance criteria from requirements.

### Property-based tests (fast-check)

- **Reordering invariance**: `classifyMeld(shuffle(cards), wildRank)` = `classifyMeld(cards, wildRank)`.
- **Shuffle is a permutation**: `shuffle(cards, rng).sort() === cards.sort()`.
- **Reproducibility**: same seed, same shuffle result.
- **Deadwood bounds**: `deadwood(cards, wildRank) <= sumPoints(cards)`.
- **bestDiscard optimality**: removing `bestDiscard(cards14)` leaves deadwood <= removing any other card.
- **Reducer determinism**: replaying actions from a seed gives identical final state.
- **Valid hand construction**: generate valid melds, concat to 13 cards, assert `canDeclare(arrangeHand(...))` and `deadwood === 0`.

### Coverage target

- 90%+ line and branch coverage on `src/engine`.
- Use `vitest --coverage` with `c8` or `istanbul`.

## Resolved Questions

1. **bestPartition pruning**: Initial design had incorrect early-exit pruning. Resolved by iterating card indices and using memoization on `(cardIndex, usedMask, hasPure, min(sequenceCount, 2), hasSet)`.

2. **bestDiscard performance**: Resolved by enumerating melds once, sharing one memo across all 14 candidates, and pre-setting each candidate's bit in usedMask with 14-bit indexing.

3. **GameState structure**: Clarified that `humanSlots` holds dealt cards in [3,3,3,4] sizes, `aiHand` is flat. Added history fields for both players and `aiTellLog`.

4. **Stock size**: Corrected to 79 cards after dealing (not 92). 106 total - 13 human - 13 AI - 1 discard = 79.

5. **turnCount semantics**: Increments after AI discards, not after human discards.

6. **Action parameters**: Added optional `cardId` to `DISCARD` and `DECLARE` for AI use. DRAW_* applies to `currentPlayer`.

7. **Error handling**: Unified errors as `EngineErrorCode` union type. `ActionResult` is now a discriminated union.

8. **scoreRound signature**: Takes `declarer: Player` to produce declarer-aware scoring.

9. **Meld validators and wild-rank cards**: Each validator (`isPureSequence`, `isImpureSequence`, `isSet`) tries all wild-rank natural/joker assignments internally (max 16). `classifyMeld` calls them and reports naturalCount/jokerCount from the assignment that produced the kind, preferring more naturals. Examples: `7H 7S 7D`, `7H JK JK`, `9H 9S 7D` (wild 7).

10. **countOuts scope**: Added to design as separate function returning `OutsAnalysis` with triangle detection. Ignores printed jokers and wild-rank cards. Triangle pairs also appear in openEndedPairs.

11. **arrangeHand slot assignment**: 4-melds to slot 3, 3-melds to slots 0-2, remaining filled with deadwood. For two 4-melds, drop a card that keeps the meld valid and of same kind (end card for sequences, any for sets). Declarable hands have exactly one 4-meld.

12. **Property test generators**: Must draw from 106-card pool without replacement and include at least one pure sequence and two sequences for valid hand tests.

13. **Shuffle testing**: Compare sorted id lists (not object references).

14. **Sorting for determinism**: `bestPartition`, `bestDiscard`, and `arrangeHand` sort cards by id on entry (using plain comparator `compareCardIds` in utils.ts). "Lower id" means `a.id < b.id`. Equal-deadwood partitions broken by lexicographically smallest meld-id list.

15. **applyWildRank idempotence**: Points recalculated from each card's base rank, so calling `applyWildRank` multiple times is safe (e.g., changing wild rank from 7 to 9 restores points of 7s). `wildRank` is source of truth for card flags.

16. **TellEvent structure**: `aiTellLog` changed from `string[]` to `TellEvent[]` with structured fields: `turn`, `type`, `cardId`, `reason`, `reasonVisible`. Only AI-seat actions append to aiTellLog. `reasonVisible = false` means hidden from human UI unless reasoning toggle is on.

17. **DISCARD flexibility**: For both seats, `DISCARD { cardId? }` may name any hand card or drawnCard. If a hand card is discarded, drawnCard takes its place.

18. **DECLARE finishing hand**: Finishing hand = (hand + drawnCard) minus finishing card. Human: apply DISCARD replacement rule to slots, evaluate slots as arranged. AI: evaluate `arrangeHand(finishing hand).slots`.

19. **sequenceOuts**: Returns the deck-1 copy of each out card (e.g., if 5H is an out, return the actual 5H from deck 1). `liveOuts`/`countOuts` match by suit+rank.

20. **Empty stock**: Stock empty and discard pile ≤ 1 card ends round as DRAW.

21. **Memo keys**: Packed integers, not strings.

22. **createInitialState RNG order**: Shuffle with `createRng(seed)`, then `wildRank = 1 + floor(rng.next() * 13)` from same rng.

23. **Uncountable base case**: Returns `dw = Infinity`. At root, if Infinity, return `{ melds: [], deadwood: total points }` (bestDiscard: total minus candidate's points).

24. **bestPartition sort-first**: Sort cards by id FIRST, then use sorted array for enumeration, search, and deadwoodCards construction.

## Dependencies

- Vitest for testing
- fast-check for property tests
- No runtime dependencies beyond TypeScript

## Definition of Done

- All 15 requirements have passing tests.
- `pnpm typecheck`, `pnpm lint`, `pnpm test` pass.
- Coverage >= 90% on `src/engine`.
- `src/engine/README.md` with function signatures and examples.
- No user-facing strings in any `src/engine` file.
