# Rummy Trainer Engine API

Pure TypeScript rule engine for 13-Card Rummy (3+3+3+4). No UI, no AI, no coach - just the rules.

All behavior is defined in `.kiro/steering/rummy-rules.md`. If this file and rummy-rules.md disagree, rummy-rules.md wins.

---

## Cards and Decks

### `createDecks(): readonly Card[]`

Creates a full double deck of 106 cards (2 × 52 suited cards + 2 printed jokers).

```ts
const deck = createDecks();
console.log(deck.length); // 106
console.log(deck[0]); 
// { id: 'deck1_hearts_1', deck: 1, suit: 'hearts', rank: 1, points: 10, 
//   isPrintedJoker: false, isWildJoker: false }
```

### `applyWildRank(cards: readonly Card[], wildRank: number): readonly Card[]`

Sets `isWildJoker: true` and `points: 0` on every non-printed card whose rank equals `wildRank`. Returns a new array.

```ts
let deck = createDecks();
deck = applyWildRank(deck, 7); // All 7s are now wild
const sevenH = deck.find(c => c.rank === 7 && c.suit === 'hearts');
console.log(sevenH?.isWildJoker); // true
console.log(sevenH?.points); // 0
```

---

## Randomness

### `createRng(seed: number): RNG`

Creates a seeded random number generator. Same seed produces the same sequence.

```ts
const rng1 = createRng(42);
const rng2 = createRng(42);
console.log(rng1.next()); // 0.374...
console.log(rng2.next()); // 0.374... (identical)
```

### `shuffle<T>(items: readonly T[], rng: RNG): readonly T[]`

Returns a new array with items in random order. Deterministic for a given seed.

```ts
const rng = createRng(123);
const deck = createDecks();
const shuffled = shuffle(deck, rng);
console.log(shuffled.length); // 106 (permutation)
```

---

## Meld Validation

### `isPureSequence(cards: readonly Card[], wildRank: number): boolean`

Returns `true` if cards form a pure sequence: 3 or 4 same-suit natural cards with consecutive ranks. Ace can be low (1) or high (14), no wrap.

```ts
const cards = [
  { rank: 5, suit: 'hearts', ... },
  { rank: 6, suit: 'hearts', ... },
  { rank: 7, suit: 'hearts', ... },
];
console.log(isPureSequence(cards, 8)); // true

const wrap = [
  { rank: 13, suit: 'hearts', ... }, // King
  { rank: 1, suit: 'hearts', ... },  // Ace
  { rank: 2, suit: 'hearts', ... },
];
console.log(isPureSequence(wrap, 8)); // false (no wrap-around)
```

### `isImpureSequence(cards: readonly Card[], wildRank: number): boolean`

Returns `true` if cards form a valid sequence only because one or more jokers substitute. Mutual exclusive with pure sequences.

```ts
const cards = [
  { rank: 5, suit: 'hearts', ... },
  { rank: 0, suit: 'joker', isPrintedJoker: true, ... }, // substitutes for 6
  { rank: 7, suit: 'hearts', ... },
];
console.log(isImpureSequence(cards, 8)); // true
console.log(isPureSequence(cards, 8)); // false (mutually exclusive)
```

### `isSet(cards: readonly Card[], wildRank: number): boolean`

Returns `true` if cards form a valid set: 3 or 4 cards with the same rank and distinct suits (jokers can fill).

```ts
const cards = [
  { rank: 9, suit: 'hearts', ... },
  { rank: 9, suit: 'spades', ... },
  { rank: 9, suit: 'diamonds', ... },
];
console.log(isSet(cards, 8)); // true

const duplicate = [
  { rank: 9, suit: 'hearts', deck: 1, ... },
  { rank: 9, suit: 'hearts', deck: 2, ... }, // duplicate suit
  { rank: 9, suit: 'spades', ... },
];
console.log(isSet(duplicate, 8)); // false
```

### `classifyMeld(cards: readonly Card[], wildRank: number): MeldClassification`

Returns `{ kind, naturalCount, jokerCount }` where `kind` is one of `PURE_SEQUENCE`, `IMPURE_SEQUENCE`, `SET`, `INVALID`. Applies precedence rule when multiple kinds could apply.

```ts
const cards = [
  { rank: 9, suit: 'hearts', ... },
  { rank: 0, suit: 'joker', isPrintedJoker: true, ... },
  { rank: 0, suit: 'joker', isPrintedJoker: true, ... },
];
const result = classifyMeld(cards, 8);
console.log(result.kind); // 'IMPURE_SEQUENCE' (precedence over SET)
console.log(result.naturalCount); // 1
console.log(result.jokerCount); // 2
```

---

## Declaration

### `evaluateDeclaration(slots: readonly (readonly Card[])[], wildRank: number): DeclarationResult`

Returns `{ valid: true }` or `{ valid: false, reasons: Reason[] }`. Checks slot sizes [3,3,3,4], every slot is a valid meld, at least one pure sequence, at least two sequences.

```ts
const slots = [
  [{ rank: 5, suit: 'hearts', ... }, { rank: 6, suit: 'hearts', ... }, { rank: 7, suit: 'hearts', ... }], // pure seq
  [{ rank: 1, suit: 'spades', ... }, { rank: 2, suit: 'spades', ... }, { rank: 3, suit: 'spades', ... }], // pure seq
  [{ rank: 9, suit: 'diamonds', ... }, { rank: 9, suit: 'clubs', ... }, { rank: 9, suit: 'spades', ... }], // set
  [{ rank: 13, suit: 'diamonds', ... }, { rank: 13, suit: 'hearts', ... }, { rank: 13, suit: 'spades', ... }, { rank: 0, suit: 'joker', ... }], // set with joker
];
const result = evaluateDeclaration(slots, 8);
console.log(result.valid); // true
```

### `canDeclare(slots: readonly (readonly Card[])[], wildRank: number): boolean`

Returns `true` if `evaluateDeclaration(...).valid` is `true`.

```ts
console.log(canDeclare(validSlots, 8)); // true
console.log(canDeclare(invalidSlots, 8)); // false
```

---

## Deadwood and Partitioning

### `deadwood(cards: readonly Card[], wildRank: number): number`

Returns the minimum points left outside a *countable* meld set. Uncapped.

```ts
const hand = [
  // 5H 6H 7H (pure seq, 0 points)
  // 2C (deadwood, 2 points)
];
console.log(deadwood(hand, 8)); // 2
```

### `handScore(cards: readonly Card[], wildRank: number): number`

Returns `min(80, deadwood(cards, wildRank))`.

```ts
const hand = /* 13 cards with 85 deadwood */;
console.log(handScore(hand, 8)); // 80 (capped)
```

### `bestPartition(cards: readonly Card[], wildRank: number): PartitionResult`

Returns `{ melds, deadwoodCards, deadwood }` with the optimal grouping. Sorts input by id first.

```ts
const hand = /* 13 cards */;
const result = bestPartition(hand, 8);
console.log(result.melds.length); // e.g. 3 (three valid melds)
console.log(result.deadwood); // e.g. 4
```

### `bestDiscard(cards: readonly Card[], wildRank: number): DiscardResult`

Returns `{ card, deadwood, partition, rest }` where removing `card` leaves the lowest deadwood. If multiple cards tie, prefers higher points, then lower id. Expects exactly 14 cards.

```ts
const hand14 = /* 14 cards */;
const result = bestDiscard(hand14, 8);
console.log(result.card.id); // 'deck1_clubs_4' (best discard)
console.log(result.deadwood); // 0 (declaring hand after discard)
```

---

## Auto-arrange

### `arrangeHand(cards: readonly Card[], wildRank: number): ArrangeResult`

Returns slots of sizes [3,3,3,4] with 4-melds in slot 3. For 14 cards, also returns `drawnCard` (equals `bestDiscard(...).card`). For 13 cards, returns slots that pass `canDeclare` if possible.

```ts
const hand13 = /* 13 cards */;
const result = arrangeHand(hand13, 8);
console.log(result.slots.map(s => s.length)); // [3, 3, 3, 4]
console.log(canDeclare(result.slots, 8)); // true (if hand is declaring)

const hand14 = /* 14 cards */;
const result14 = arrangeHand(hand14, 8);
console.log(result14.drawnCard?.id); // 'deck1_clubs_4'
```

---

## Scoring

### `scoreRound(declarer: Player, humanHand: readonly Card[], aiHand: readonly Card[], declarationResult: DeclarationResult, wildRank: number): RoundResult`

Returns `{ winner, scores, declarationReasons }`. Valid declaration: declarer scores 0, opponent scores `handScore(opponent hand)`. Invalid: declarer scores 80, opponent scores 0.

```ts
const result = scoreRound('human', humanHand, aiHand, { valid: true }, 8);
console.log(result.winner); // 'human'
console.log(result.scores); // { human: 0, ai: 23 }

const invalid = scoreRound('human', humanHand, aiHand, { valid: false, reasons: [...] }, 8);
console.log(invalid.scores); // { human: 80, ai: 0 }
```

---

## Game State and Reducer

### `createInitialState(seed: number, options?: Partial<InitialStateOptions>): GameState`

Creates the initial game state: shuffles with `createRng(seed)`, chooses `wildRank` from RNG (unless provided in options), deals 13 to human (slots [3,3,3,4]), 13 to AI (flat), 1 to discard pile (stock has 79), sets `phase: "DRAW"`, `turnCount: 1`, `currentPlayer: "human"`.

```ts
const state = createInitialState(42);
console.log(state.stock.length); // 79
console.log(state.humanSlots.flat().length); // 13
console.log(state.aiHand.length); // 13
console.log(state.discardPile.length); // 1
console.log(state.wildRank); // 1-13 (from RNG)
```

### `reduce(state: GameState, action: GameAction): ReduceResult`

Applies an action to the state. Returns `{ ok: true, state: newState }` or `{ ok: false, error: EngineErrorCode, state: unchanged }`.

**Actions:**
- `DRAW_DECK` / `DRAW_DISCARD` (DRAW phase): move card to `drawnCard`, set phase to DISCARD
- `SWAP { from, to }` (DISCARD phase): exchange two positions
- `DISCARD { cardId? }` (DISCARD phase): move card to discard pile, pass turn
- `DECLARE { cardId? }` (DISCARD phase): evaluate declaration, score, end game

```ts
let state = createInitialState(42);
let result = reduce(state, { type: 'DRAW_DECK' });
if (result.ok) state = result.state;

result = reduce(state, { type: 'DISCARD' }); // discards drawnCard
if (result.ok) state = result.state;
```

---

## Pattern Primitives

### `sequenceOuts(cardA: Card, cardB: Card): readonly Card[]`

Returns deck-1 copies of distinct cards that complete a pure 3-run from a same-suit consecutive pair.

```ts
const c5H = { rank: 5, suit: 'hearts', ... };
const c6H = { rank: 6, suit: 'hearts', ... };
const outs = sequenceOuts(c5H, c6H);
console.log(outs.map(c => c.rank)); // [4, 7] (4H and 7H)

const cAH = { rank: 1, suit: 'hearts', ... };
const c2H = { rank: 2, suit: 'hearts', ... };
const outs2 = sequenceOuts(cAH, c2H);
console.log(outs2.map(c => c.rank)); // [3] (edge pair, 1 out)
```

### `countOuts(hand: readonly Card[], wildRank: number): OutsAnalysis`

Returns `{ openEndedPairs, edgePairs, triangles }`. Filters out printed jokers and wild-rank cards. Triangles have exactly 4 outs (2 sequence + 2 set).

```ts
const hand = [
  { rank: 6, suit: 'hearts', ... },
  { rank: 7, suit: 'hearts', ... },
  { rank: 6, suit: 'spades', ... },
];
const result = countOuts(hand, 8);
console.log(result.triangles.length); // 1
console.log(result.triangles[0]?.outs.length); // 4 (5H, 8H, 6D, 6C)
```

### `liveOuts(outs: readonly Card[], visibleCards: readonly Card[]): { cards: number; copies: number }`

Returns the number of distinct out cards with unseen copies (`cards`) and the total unseen copies (`copies`). Visible = own hand + discard pile + opponent's picked cards.

```ts
const outs = [/* 4H, 7H */];
const visible = [/* one 4H is visible */];
const result = liveOuts(outs, visible);
console.log(result.cards); // 2 (both 4H and 7H have unseen copies)
console.log(result.copies); // 3 (1 copy of 4H + 2 copies of 7H)
```

### `isNearSameSuit(a: Card, b: Card, maxDistance: number): boolean`

Returns `true` if both cards share a suit and their rank distance is at most `maxDistance`. Ace counts as 1 or 14 (smaller distance wins). Distance 0 (identical card) counts. Jokers return `false`.

```ts
const AS = { rank: 1, suit: 'spades', ... };
const QS = { rank: 12, suit: 'spades', ... };
console.log(isNearSameSuit(AS, QS, 2)); // true (Ace as 14: |14-12| = 2)

const KH = { rank: 13, suit: 'hearts', ... };
const AH = { rank: 1, suit: 'hearts', ... };
console.log(isNearSameSuit(KH, AH, 1)); // true (Ace as 14: |14-13| = 1)
```

### `isSameRankOtherSuit(a: Card, b: Card): boolean`

Returns `true` for equal ranks in different suits.

```ts
const c6H = { rank: 6, suit: 'hearts', ... };
const c6S = { rank: 6, suit: 'spades', ... };
console.log(isSameRankOtherSuit(c6H, c6S)); // true
```

---

## M1-Engine-Patch Functions

### `getPoints(card: Card, wildRank: number): number`

Returns the points value of a card given the wildRank. Printed jokers and wild-rank cards return 0, A/10/J/Q/K return 10, 2-9 return face value.

```ts
const kh = { rank: 13, suit: 'hearts', isPrintedJoker: false, ... };
console.log(getPoints(kh, 8)); // 10

const c8h = { rank: 8, suit: 'hearts', isPrintedJoker: false, ... };
console.log(getPoints(c8h, 8)); // 0 (wild joker)

const c5d = { rank: 5, suit: 'diamonds', isPrintedJoker: false, ... };
console.log(getPoints(c5d, 8)); // 5
```

### `isWild(card: Card, wildRank: number): boolean`

Returns `true` if the card is a wild joker (rank equals wildRank and not a printed joker).

```ts
const c8h = { rank: 8, suit: 'hearts', isPrintedJoker: false, ... };
console.log(isWild(c8h, 8)); // true

const joker = { rank: 0, suit: 'joker', isPrintedJoker: true, ... };
console.log(isWild(joker, 8)); // false (printed joker, not wild)
```

### `discardOptions(cards14: readonly Card[], wildRank: number): DiscardOption[]`

Returns all 14 possible discard options sorted by total order: deadwood ascending (lower is better), points descending (higher is better), neighbourCount ascending (isolated cards preferred), card.id ascending (deterministic tie-breaker). Each option includes: card, rest (13 cards), partition, deadwood, points, neighbourCount.

**Performance:** Completes in ~40-50ms per call (< 100ms design target).

```ts
const hand14 = /* 14 cards */;
const options = discardOptions(hand14, 8);

console.log(options.length); // 14 (one per card)
console.log(options[0]!.card.id); // 'deck1_clubs_4' (best discard)
console.log(options[0]!.deadwood); // 0 (resulting deadwood)
console.log(options[0]!.points); // 4 (card points)
console.log(options[0]!.neighbourCount); // 0 (isolated)

// Throws error if not exactly 14 cards
try {
  discardOptions(hand13, 8);
} catch (e) {
  console.log(e.message); // 'discardOptions requires exactly 14 cards'
}
```

### `neighbourCount(card: Card, hand: readonly Card[], wildRank: number): number`

Counts neighboring cards for a given card. A neighbor is a card that is either same suit with rank distance ≤ 2, or same rank with different suit. Wild jokers and printed jokers have no neighbors (always returns 0). Wild jokers and printed jokers are not counted as neighbors for other cards.

```ts
const c6h = { rank: 6, suit: 'hearts', ... };
const c7h = { rank: 7, suit: 'hearts', ... };
const c8h = { rank: 8, suit: 'hearts', ... }; // wild when wildRank=8
const hand = [c6h, c7h, c8h];

console.log(neighbourCount(c6h, hand, 8)); // 1 (only 7H is near, 8H is wild)
console.log(neighbourCount(c7h, hand, 8)); // 1 (only 6H is near, 8H is wild)
console.log(neighbourCount(c8h, hand, 8)); // 0 (wild jokers have no neighbors)

const c9h = { rank: 9, suit: 'hearts', ... };
const c9s = { rank: 9, suit: 'spades', ... };
const hand2 = [c9h, c9s];
console.log(neighbourCount(c9h, hand2, 8)); // 1 (9S, same rank)
```

### `isolated(card: Card, hand: readonly Card[], wildRank: number): boolean`

Returns `true` if a card is isolated (has no neighbors and is not a joker). Jokers are never isolated.

```ts
const ks = { rank: 13, suit: 'spades', ... };
const c2h = { rank: 2, suit: 'hearts', ... };
const hand = [ks, c2h]; // unrelated cards

console.log(isolated(ks, hand, 8)); // true (no neighbors)
console.log(isolated(c2h, hand, 8)); // true (no neighbors)

const c8h = { rank: 8, suit: 'hearts', ... };
const hand2 = [c8h, c2h];
console.log(isolated(c8h, hand2, 8)); // false (wild joker, never isolated)
```

### `AUTO_ARRANGE` Action

Applies the best 3+3+3+4 partition to `humanSlots`. Works in any phase, leaves `drawnCard` unchanged.

```ts
let state = createInitialState(42);
// ... play some turns ...

// Rearrange human's slots to optimal partition
const result = reduce(state, { type: 'AUTO_ARRANGE' });
if (result.ok) {
  state = result.state;
  console.log(state.humanSlots); // Rearranged to best partition
}

// Error if game is over
const gameOverState = { ...state, result: { ... } };
const errorResult = reduce(gameOverState, { type: 'AUTO_ARRANGE' });
console.log(errorResult.ok); // false
console.log(errorResult.error); // 'GAME_OVER'
```

---

## Constants

All constants are defined in `src/engine/constants.ts`:

```ts
export const SLOT_SIZES = [3, 3, 3, 4] as const;
export const DECK_COUNT = 2;
export const MIN_NATURAL_CARDS = 1;
export const INVALID_DECLARATION_PENALTY = 80;
export const MAX_HAND_SCORE = 80;
export const MAX_TURNS = 100;
```

---

## Types

All types are defined in `src/engine/types.ts`. Key interfaces:

- `Card`: `{ id, deck, suit, rank, points, isPrintedJoker, isWildJoker }`
- `MeldKind`: `"PURE_SEQUENCE" | "IMPURE_SEQUENCE" | "SET" | "INVALID"`
- `DeclarationReason`: `"WRONG_SLOT_SIZES" | "INVALID_MELD" | "NO_PURE_SEQUENCE" | "NEED_SECOND_SEQUENCE"`
- `GameState`: Full game state with stock, discard, hands, slots, phase, turnCount, etc.
- `GameAction`: Union of `{ type: 'DRAW_DECK' | 'DRAW_DISCARD' | 'SWAP' | 'DISCARD' | 'DECLARE', ... }`

---

## Rules Reference

For complete rule definitions, fixtures, and examples, see `.kiro/steering/rummy-rules.md`.
