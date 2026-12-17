# Tasks: M1 Headless Rule Engine

Work order: constants and types → cards and decks → seeded RNG → meld validators → classifyMeld → declaration → deadwood and bestPartition → scoring → arrangeHand → reducer → outs and proximity helpers.

Each task writes tests first. Each lists which requirement it satisfies.

---

## Task 1: Constants and Types

**Goal:** Define all constants and TypeScript types.

**Satisfies:** Requirement 13 (purity and architecture)

**Files:**
- `src/engine/constants.ts` (already exists)
- `src/engine/types.ts`

**Steps:**

1. Verify `src/engine/constants.ts` has all constants from `rummy-rules.md` section 7:
   - `SLOT_SIZES = [3, 3, 3, 4] as const`
   - `DECK_COUNT = 2`
   - `MIN_NATURAL_CARDS = 1`
   - `INVALID_DECLARATION_PENALTY = 80`
   - `MAX_HAND_SCORE = 80`
   - `MAX_TURNS = 100`

2. Create `src/engine/types.ts` with all types from design.md:
   - `Suit`, `Card`, `MeldKind`, `MeldClassification`
   - `DeclarationReason`, `DeclarationFailure`, `DeclarationResult`
   - `Partition`, `ArrangedHand`, `Rng`
   - `Phase`, `Player`, `GameState`, `RoundResult`
   - `Action`, `CardPosition`, `ActionResult`, `EngineErrorCode`
   - `OutCounts`, `Triangle`, `OutsAnalysis`
   - `TellEventType`, `TellEvent`

3. Write test `src/engine/constants.test.ts` (already exists) verifying values.

4. Write test `src/engine/types.test.ts` asserting that example objects match the types (compile-time check).

**Done when:**
- `pnpm typecheck` passes.
- Constants test passes.
- No `any` in types.

---

## Task 2: Cards and Decks

**Goal:** Create 106 cards with correct ids, suits, ranks, points and flags.

**Satisfies:** Requirement 1 (card model and decks)

**Files:**
- `src/engine/cards.ts`
- `src/engine/cards.test.ts`

**Steps:**

1. Write tests first in `cards.test.ts`:
   - `createDecks()` returns exactly 106 cards
   - 2 decks × 52 suited cards + 2 printed jokers
   - Each card has unique id: `deck{1|2}_{suit}_{rank}` or `deck{1|2}_joker_0`
   - Points: A,K,Q,J,10 = 10; 2-9 = face value; jokers = 0
   - Printed jokers: `suit: "joker"`, `rank: 0`, `isPrintedJoker: true`, `isWildJoker: false`, `points: 0`
   - All non-jokers: `isPrintedJoker: false`, `isWildJoker: false` initially
   - `applyWildRank(cards, wildRank)` sets `isWildJoker: true` and `points: 0` for non-printed cards with matching rank
   - Points are recalculated from each card's base rank each time
   - Card flags remain consistent with `wildRank` (wildRank is source of truth)
   - `applyWildRank(applyWildRank(cards, 7), 9)` restores points of 7s
   - `applyWildRank` with `wildRank < 1` or `wildRank > 13` throws `RangeError`
   - `applyWildRank` does not mutate input

2. Implement `createDecks()`:
   - Loop over `deck: 1 | 2`, suits `["hearts", "diamonds", "clubs", "spades"]`, ranks 1-13
   - Create card objects with correct id, points calculation
   - Add printed jokers

3. Implement `applyWildRank(cards, wildRank)`:
   - Validate `wildRank` range, throw if invalid
   - For each card, recalculate points from base rank (A,K,Q,J,10 = 10; 2-9 = face; jokers/wild = 0)
   - Return new array with updated `isWildJoker` and `points` flags based on new wildRank

**Done when:**
- All tests pass.
- `createDecks()` returns 106 distinct cards.
- `applyWildRank` correctly flags wild jokers and throws on bad input.

---

## Task 3: Seeded RNG

**Goal:** Implement deterministic PRNG and shuffle.

**Satisfies:** Requirement 2 (deterministic randomness)

**Files:**
- `src/engine/rng.ts`
- `src/engine/rng.test.ts`

**Steps:**

1. Write tests first in `rng.test.ts`:
   - `createRng(seed)` called twice with same seed produces identical sequences
   - `shuffle(cards, rng)` returns a permutation (same card ids, different order)
   - `shuffle` does not mutate input
   - Same seed + same input = same shuffle result (compare sorted id lists, not object references)
   - Property test: `shuffle` always returns a permutation (same length, same set of ids)
   - Property test: same seed produces identical shuffle

2. Implement `createRng(seed)`:
   - Use a simple, fast PRNG (e.g. Mulberry32 or SplitMix32)
   - Return `{ next(): number }` that produces values in [0, 1)

3. Implement `shuffle<T>(items, rng)`:
   - Fisher-Yates shuffle using `rng.next()`
   - Return new array, leave input unchanged

4. Add ESLint rule enforcement test:
   - Verify `src/engine` has no `Math.random`, `Date.now`, or `new Date()` (lint already enforces this)

**Done when:**
- All tests pass.
- Shuffles are reproducible.
- Property tests confirm permutation and determinism.

---

## Task 4: Meld Validators

**Goal:** Implement `isPureSequence`, `isImpureSequence`, `isSet` independently.

**Satisfies:** Requirements 3, 4, 5 (pure sequence, impure sequence, set validation)

**Note:** Each validator is independent. A group like `9H JK JK` returns true for both `isSet` and `isImpureSequence`. Final classification is determined by `classifyMeld` precedence in Task 5.

**Files:**
- `src/engine/meld-validators.ts`
- `src/engine/meld-validators.test.ts`
- `src/engine/__fixtures__/melds.json`

**Steps:**

1. Create `__fixtures__/melds.json` with all 27 rows from `rummy-rules.md` section 2.6, plus examples `7H 7S 7D`, `7H JK JK`, `9H 9S 7D` (wild 7), format:
   ```json
   [
     {
       "id": 1,
       "cards": ["5H", "6H", "7H"],
       "wildRank": 8,
       "isPure": true,
       "isImpure": false,
       "isSet": false,
       "expected": "PURE_SEQUENCE",
       "why": "consecutive, same suit"
     },
     ...
   ]
   ```

2. Write helper `parseCardShorthand(str: string): Card` for test fixtures (e.g. "5H" → card object with rank 5, suit hearts).

3. Write tests first in `meld-validators.test.ts`:
   - Load `melds.json`, for each row:
     - Parse cards
     - Assert `isPureSequence(cards, wildRank)` matches `isPure` field
     - Assert `isImpureSequence(cards, wildRank)` matches `isImpure` field
     - Assert `isSet(cards, wildRank)` matches `isSet` field
   - Test that `9H JK JK` (wild 8) returns `true` for both `isSet` and `isImpureSequence`
   - Test wild-rank examples: `7H 7S 7D` (wild 7) is a set, `7H JK JK` (wild 7) is both set and impure, `9H 9S 7D` (wild 7) is a set
   - Property test: reordering cards does not change validation result
   - Edge cases: size 2, size 5, duplicate card ids, mixed suits, wrap-around, all-joker groups

4. Implement `isPureSequence(cards, wildRank)`:
   - Check size 3 or 4
   - Check all same suit (not joker)
   - Check no printed jokers
   - Check no duplicate card ids
   - Try all natural assignments of wild-rank cards (max 16 combinations)
   - For each assignment where all wild-rank cards play naturally: sort by rank, check strictly consecutive (handle Ace as 1 or 14)
   - Return true if any all-natural assignment is valid

5. Implement `isImpureSequence(cards, wildRank)`:
   - If `isPureSequence` returns true, return false (mutually exclusive)
   - Check size 3 or 4
   - Try all natural/joker assignments of wild-rank cards (max 16 combinations)
   - For each assignment:
     - Identify jokers (printed or wild-rank cards acting as substitutes in this assignment)
     - Check at least `MIN_NATURAL_CARDS` natural cards
     - Check natural cards share suit and have distinct ranks
     - Check span (trying Ace as 1, then 14) fits within group size
     - Verify no wrap-around needed
   - Return true if any assignment is valid

6. Implement `isSet(cards, wildRank)`:
   - Check size 3 or 4
   - Try all natural/joker assignments of wild-rank cards (max 16 combinations)
   - For each assignment:
     - Identify jokers (printed or wild-rank cards acting as substitutes in this assignment)
     - Check at least `MIN_NATURAL_CARDS` natural cards
     - Check natural cards share rank and have distinct suits
   - Return true if any assignment is valid

**Done when:**
- All 27 fixture rows pass.
- Property test for reordering passes.
- Edge cases handled correctly.

---

## Task 5: Meld Classification

**Goal:** Implement `classifyMeld` with player-favoured precedence.

**Satisfies:** Requirement 6 (meld classification)

**Files:**
- `src/engine/classify.ts`
- `src/engine/classify.test.ts`

**Steps:**

1. Write tests first in `classify.test.ts`:
   - Load `melds.json`, for each row:
     - Assert `classifyMeld(cards, wildRank).kind` matches expected
   - Assert `naturalCount` and `jokerCount` are correct
   - Test precedence: `9H JK JK` (wild 8) → `IMPURE_SEQUENCE` not `SET`
   - Property test: reordering does not change classification

2. Implement `classifyMeld(cards, wildRank)`:
   - Apply precedence: `PURE_SEQUENCE` > `IMPURE_SEQUENCE` > `SET` > `INVALID`
   - Try `isPureSequence`, if true return `{ kind: "PURE_SEQUENCE", ... }`
   - Try `isImpureSequence`, if true return `{ kind: "IMPURE_SEQUENCE", ... }`
   - Try `isSet`, if true return `{ kind: "SET", ... }`
   - Otherwise return `{ kind: "INVALID", ... }`
   - Count natural cards and jokers based on the final classification

**Done when:**
- All fixture rows classify correctly.
- Precedence rule 2.5 is enforced.

---

## Task 6: Declaration Validation

**Goal:** Implement `evaluateDeclaration` and `canDeclare`.

**Satisfies:** Requirement 7 (declaration validation)

**Files:**
- `src/engine/declaration.ts`
- `src/engine/declaration.test.ts`
- `src/engine/__fixtures__/declarations.json`

**Steps:**

1. Create `__fixtures__/declarations.json` with all rows from `rummy-rules.md` section 3:
   ```json
   [
     {
       "slots": [
         ["5H", "6H", "7H"],
         ["AS", "2S", "3S"],
         ["9D", "9C", "9S"],
         ["KD", "KH", "KS", "JK"]
       ],
       "wildRank": 8,
       "valid": true
     },
     ...
   ]
   ```

2. Write tests first in `declaration.test.ts`:
   - Load `declarations.json`, for each row:
     - Assert `evaluateDeclaration(slots, wildRank)` matches expected result
   - Test `WRONG_SLOT_SIZES` returned alone when sizes != [3,3,3,4]
   - Test `INVALID_MELD` with slotIndex for each bad slot
   - Test `NO_PURE_SEQUENCE` and `NEED_SECOND_SEQUENCE`
   - Test `canDeclare` returns boolean

3. Implement `evaluateDeclaration(slots, wildRank)`:
   - Check slot sizes; if not [3,3,3,4] return `{ valid: false, reasons: [{ reason: "WRONG_SLOT_SIZES" }] }`
   - Classify each slot; collect failures with `slotIndex`
   - Check at least one pure sequence; if not, add `NO_PURE_SEQUENCE`
   - Count sequences (pure + impure); if < 2, add `NEED_SECOND_SEQUENCE`
   - If no reasons, return `{ valid: true }`

4. Implement `canDeclare(slots, wildRank)`:
   - Return `evaluateDeclaration(slots, wildRank).valid`

**Done when:**
- All fixture rows pass.
- Reasons are correct and complete.

---

## Task 7: Deadwood and Best Partition

**Goal:** Implement `bestPartition`, `deadwood`, `handScore`, `bestDiscard` using bitmask search.

**Satisfies:** Requirements 8, 15 (deadwood, partitioning, performance)

**Files:**
- `src/engine/partition.ts`
- `src/engine/partition.test.ts`
- `src/engine/utils.ts` (internal helpers)
- `src/engine/utils.test.ts`

**Steps:**

1. Write tests first in `partition.test.ts`:
   - Test `bestPartition` with a hand that has 0 deadwood and can declare
   - Test `bestPartition` with a hand that has only one pure sequence (sets should not count)
   - Test `bestPartition` sorts cards by id on entry
   - Test equal-deadwood tie-breaking: lexicographically smallest meld-id list wins
   - Test `deadwood` returns same value as `bestPartition(...).deadwood`
   - Test `handScore` returns `min(80, deadwood)`
   - Test `bestDiscard(cards14, wildRank)` returns `{ card, deadwood, partition, rest }`
   - Test `bestDiscard` removes the card that leaves lowest deadwood
   - Test `bestDiscard` sorts cards by id on entry
   - Test tie-breaking: higher points first, then lower card id
   - Test deterministic partition tie-breaking (prefer lower card ids in melds)
   - Property test: `deadwood(cards, wildRank) <= sumPoints(cards)`
   - Property test: generate valid melds (at least 1 pure seq + 2 sequences total), concat to 13 cards, assert `deadwood === 0` and `canDeclare(arrangeHand(...))`
   - Property test: `bestDiscard` is optimal (removing any other card leaves >= deadwood)
   - Performance test: `bestPartition` on 14 cards completes in < 50ms (measure average over 100 runs)
   - Performance test: `bestDiscard` on 14 cards completes in < 100ms (measure average over 100 runs)

2. Implement helper functions in `utils.ts`:
   - `combinations<T>(items: T[], k: number): T[][]` — generate all k-combinations
   - `sumPoints(cards: Card[]): number` — total points
   - `compareCardIds(a: Card, b: Card): number` — plain comparator: `a.id < b.id ? -1 : a.id > b.id ? 1 : 0` ("lower id" means this ordering)
   - `computeMask(subset: Card[], allCards: Card[]): number` — bitmask for subset
   - `sumPointsInMask(cards: Card[], mask: number): number` — total points of cards in mask

3. Implement `bestPartition(cards, wildRank)`:
   - Sort cards by id first using `compareCardIds`
   - Enumerate all valid 3- and 4-card melds from sorted array with `classifyMeld`
   - Store each as `{ cards, mask, kind, lowestBit }`
   - Recursive search by card index (see design.md pseudo-code):
     - For each unused card, either leave as deadwood or take a meld containing it as lowest bit
     - Memoize on packed integer key: `(cardIndex, usedMask, hasPure, min(sequenceCount, 2), hasSet)`
     - Uncountable base case returns `dw = Infinity`
     - Enforce countability rules
     - Break equal-deadwood ties by lexicographically smallest meld-id list
   - At root, if `dw === Infinity`, return `{ melds: [], deadwoodCards: sortedCards, deadwood: total points }`
   - Otherwise return `{ melds, deadwoodCards, deadwood }` from sorted array

4. Implement `deadwood(cards, wildRank)`:
   - Return `bestPartition(cards, wildRank).deadwood`

5. Implement `handScore(cards, wildRank)`:
   - Return `Math.min(MAX_HAND_SCORE, deadwood(cards, wildRank))`

6. Implement `bestDiscard(cards, wildRank)`:
   - Sort cards by id on entry using `compareCardIds`
   - Enumerate all valid 3- and 4-card melds once with 14-bit indexing from sorted array
   - Create one shared memo for all candidates (packed integer keys)
   - For each candidate (bit i):
     - Filter melds that don't contain bit i
     - Run search with candidateMask = (1 << i) pre-set in usedMask
     - Exclude candidate's points from deadwood sum
     - If result is Infinity, deadwood = total points minus candidate points
   - Find minimum deadwood; tie-break by higher points, then lower card id (using `compareCardIds`)
   - Return `{ card, deadwood, partition, rest }`

**Done when:**
- All tests pass.
- Property tests confirm correctness.
- Performance test shows < 50ms average.

---

## Task 8: Round Scoring

**Goal:** Implement `scoreRound`.

**Satisfies:** Requirement 9 (round scoring)

**Files:**
- `src/engine/scoring.ts`
- `src/engine/scoring.test.ts`

**Steps:**

1. Write tests first in `scoring.test.ts`:
   - Valid declaration: declarer 0, opponent `handScore(opponent hand)`
   - Invalid declaration: declarer 80, opponent 0
   - Test `declarer` field is included in result
   - Test that `declarationResult` is included in `RoundResult`
   - Test opponent score never exceeds 80
   - Test winner is set correctly (Player | "draw")

2. Implement `scoreRound(declarer, declarerHand, opponentHand, wildRank, declarationResult)`:
   - If `declarationResult.valid`:
     - `declarerScore = 0`
     - `opponentScore = handScore(opponentHand, wildRank)`
     - `winner = declarer`
   - Else:
     - `declarerScore = INVALID_DECLARATION_PENALTY`
     - `opponentScore = 0`
     - `winner = opponent (the other player)`
   - Return `{ declarer, winner, humanScore, aiScore, declarationResult }` with declarer-aware scores

**Done when:**
- All tests pass.
- Scoring matches requirements exactly.

---

## Task 9: Auto-arrange

**Goal:** Implement `arrangeHand`.

**Satisfies:** Requirement 10 (smart auto-group)

**Files:**
- `src/engine/arrange.ts`
- `src/engine/arrange.test.ts`

**Steps:**

1. Write tests first in `arrange.test.ts`:
   - Test `arrangeHand(cards13, wildRank)` returns slots of sizes [3,3,3,4]
   - Test `arrangeHand` sorts cards by id on entry
   - Test meld cards are placed in slots of matching size
   - Test deadwood cards fill remaining slots
   - Test `canDeclare(result.slots, wildRank)` is true when hand has 0 deadwood
   - Test `arrangeHand(cards14, wildRank)` returns 13 cards in slots + `drawnCard = bestDiscard(...).card`
   - Test case: no 4-card meld → one 3-card meld + one deadwood card in slot 3
   - Test case: one 4-card meld → goes to slot 3, three 3-card melds to slots 0-2
   - Test case: two 4-card melds → drop a card that keeps the meld valid and of the same kind (end card for sequences, any for sets), place remaining 4-meld in slot 3
   - Test case: dropping the lowest id would break a sequence → drop a different card
   - Test case: four 3-card melds → one goes to slot 3 with one deadwood card
   - Property test: same cards (different order) produce same arrangement

2. Implement `arrangeHand(cards, wildRank)`:
   - Sort cards by id on entry using `compareCardIds`
   - If 14 cards: find `bestDiscard`, use `rest` for slots
   - Run `bestPartition(cards13, wildRank)`
   - Separate melds by size (3-card, 4-card)
   - Handle slot assignment:
     - 4-melds to slot 3, 3-melds to slots 0-2
     - For two 4-melds: drop a card that keeps the meld valid and of same kind (end card for sequences, any for sets)
     - Remaining slots filled with deadwood deterministically
   - Return `{ slots, drawnCard? }`

**Done when:**
- All tests pass.
- Arranged hands are valid when deadwood = 0.

---

## Task 10: Reducer and Game State

**Goal:** Implement `createInitialState` and `reduce`.

**Satisfies:** Requirement 11 (game state and reducer)

**Files:**
- `src/engine/reducer.ts`
- `src/engine/reducer.test.ts`

**Steps:**

1. Write tests first in `reducer.test.ts`:
   - Test `createInitialState(seed)`: 13 cards to humanSlots (sizes [3,3,3,4]), 13 to aiHand (flat), 1 to discard pile, 79 in stock, `phase: "DRAW"`, `turnCount: 1`, `currentPlayer: "human"`, `wildRank` from `1 + floor(rng.next() * 13)` after shuffle
   - Test `createInitialState(seed, { wildRank })` uses provided wildRank
   - Test `reduce(state, DRAW_DECK)` in DRAW phase for currentPlayer: moves top of stock to `drawnCard`, sets `phase: "DISCARD"`
   - Test `reduce(state, DRAW_DISCARD)` in DRAW phase for currentPlayer: moves top of discard to `drawnCard`, sets `phase: "DISCARD"`, adds card to appropriate `PickedFromDiscardHistory`
   - Test `reduce(state, SWAP(a, b))` in DISCARD phase: swaps two card positions
   - Test `reduce(state, DISCARD)` in DISCARD phase: if no cardId, moves `drawnCard` to discard pile
   - Test `reduce(state, DISCARD { cardId })` in DISCARD phase: if cardId names a hand card, that card is discarded and drawnCard takes its place in hand
   - Test `reduce(state, DISCARD)` after AI discard: increments `turnCount`
   - Test `reduce(state, DECLARE)` for human: finishing hand = (humanSlots + drawnCard) minus finishing card, apply DISCARD replacement rule, evaluate slots as arranged
   - Test `reduce(state, DECLARE)` for AI: finishing hand = (aiHand + drawnCard) minus finishing card, evaluate `arrangeHand(finishing hand).slots`
   - Test `reduce(state, action { reason })` appends TellEvent to aiTellLog only for AI-seat actions
   - Test illegal actions return `{ ok: false, error: EngineErrorCode }` and leave state unchanged
   - Test stock empty and discard pile ≤ 1 card: ends round as "draw"
   - Test stock empty and discard pile > 1 card: reshuffle with seed `seed + reshuffleCount`
   - Test turn cap: if `turnCount > MAX_TURNS`, end as "draw", both sides score `handScore`
   - Property test: replaying actions from a seed gives identical state
   - Test: total card count is always 106

2. Implement `createInitialState(seed, options?)`:
   - Create decks
   - Create rng with `createRng(seed)`
   - Shuffle with the rng
   - Choose `wildRank = 1 + Math.floor(rng.next() * 13)` from same rng (or use `options.wildRank`)
   - Apply wild rank to all cards
   - Deal 13 to humanSlots (sizes [3,3,3,4]), 13 to aiHand (flat), 1 to discard pile (stock has 79 remaining)
   - Initialize `drawnCard: null`, `phase: "DRAW"`, `currentPlayer: "human"`, `turnCount: 1`
   - Initialize history arrays and aiTellLog

3. Implement `reduce(state, action)`:
   - Validate action is legal for current phase/player
   - If illegal, return `{ ok: false, error: EngineErrorCode }`
   - Apply action:
     - `DRAW_DECK` / `DRAW_DISCARD`: move card for `currentPlayer`, change phase, update appropriate history. If `reason` provided and `currentPlayer === "ai"`, append TellEvent.
     - `SWAP`: swap positions
     - `DISCARD { cardId? }`: if cardId names a hand card, discard that card and move drawnCard to its place; otherwise discard drawnCard. Pass turn, increment `turnCount` after AI discard. If `reason` provided and AI-seat action, append TellEvent.
     - `DECLARE { cardId? }`: compute finishing hand = (hand + drawnCard) minus finishing card. For human: apply DISCARD replacement rule to slots, evaluate slots as arranged. For AI: evaluate `arrangeHand(finishing hand).slots`. Score with `declarer = currentPlayer`, set result. If `reason` provided and AI-seat action, append TellEvent.
   - Handle stock empty and discard pile ≤ 1 card: end as "draw"
   - Handle stock empty and discard pile > 1 card: reshuffle
   - Handle turn cap: end as "draw"
   - Return `{ ok: true, state: newState }`

**Done when:**
- All tests pass.
- Reducer is pure (no mutations).
- Property test confirms determinism.

---

## Task 11: Outs and Proximity Helpers

**Goal:** Implement `sequenceOuts`, `countOuts`, `liveOuts`, `isNearSameSuit`, `isSameRankOtherSuit`.

**Satisfies:** Requirement 12 (pattern primitives)

**Files:**
- `src/engine/outs.ts`
- `src/engine/outs.test.ts`
- `src/engine/proximity.ts`
- `src/engine/proximity.test.ts`

**Steps:**

1. Write tests first in `outs.test.ts`:
   - Test `sequenceOuts(5H, 6H)` returns deck-1 copies `[deck1_hearts_4, deck1_hearts_7]`
   - Test `sequenceOuts(AH, 2H)` returns `[deck1_hearts_3]`
   - Test `sequenceOuts(KH, AH)` returns `[deck1_hearts_12]` (ace high)
   - Test `sequenceOuts(2H, 3H)` returns `[deck1_hearts_1, deck1_hearts_4]`
   - Test `sequenceOuts(QH, KH)` returns `[deck1_hearts_11, deck1_hearts_1]`
   - Test `countOuts(hand, wildRank)` with open-ended pairs
   - Test `countOuts` ignores printed jokers and wild-rank cards
   - Test `countOuts` detects triangles (open-ended pair + different-suit third card of rank r or r+1)
   - Test triangle has exactly 4 outs
   - Test triangle pair also appears in openEndedPairs
   - Test `countOuts` matches cards by suit+rank
   - Test `liveOuts(outs, visibleCards)` with varying visible copies, matching by suit+rank
   - Test `liveOuts` returns correct `{ cards, copies }`

2. Write tests first in `proximity.test.ts`:
   - Test `isNearSameSuit(5H, 7H, 2)` returns true
   - Test `isNearSameSuit(5H, 8H, 2)` returns false
   - Test `isNearSameSuit(AH, 2H, 1)` returns true (Ace as 1)
   - Test `isNearSameSuit(KH, AH, 1)` returns true (Ace as 14)
   - Test `isNearSameSuit(5H, 5H, 0)` returns true (identical, distance 0)
   - Test `isNearSameSuit(JK, 5H, 10)` returns false (joker)
   - Test `isSameRankOtherSuit(5H, 5D)` returns true
   - Test `isSameRankOtherSuit(5H, 5H)` returns false (same suit)
   - Test `isSameRankOtherSuit(JK, 5H)` returns false (joker)

3. Implement `sequenceOuts(cardA, cardB)`:
   - Check same suit and consecutive ranks
   - Return the deck-1 copy of distinct cards at ranks r-1 and r+2 (within 1-14)
   - Handle Ace as 1 or 14

4. Implement `countOuts(hand, wildRank)`:
   - Filter out printed jokers and wild-rank cards
   - Find all same-suit consecutive pairs from remaining cards
   - Classify as open-ended (2 outs) or edge (1 out)
   - Detect triangles: open-ended pair + different-suit card with rank r or r+1
   - Pairs that form triangles also appear in openEndedPairs
   - Match cards by suit+rank
   - Return `{ openEndedPairs, edgePairs, triangles }` with computed outs

5. Implement `liveOuts(outs, visibleCards)`:
   - Count visible copies of each out card (match by suit+rank)
   - For each out, compute `max(0, 2 - visibleCount)`
   - Sum to get `copies`
   - Count distinct outs with at least one unseen copy to get `cards`

6. Implement `isNearSameSuit(a, b, maxDistance)`:
   - If either is joker, return false
   - If suits differ, return false
   - Compute rank distance (handle Ace as 1 or 14, take smaller)
   - Return `distance <= maxDistance`

7. Implement `isSameRankOtherSuit(a, b)`:
   - If either is joker, return false
   - Return `a.rank === b.rank && a.suit !== b.suit`

**Done when:**
- All tests pass.
- Edge cases for Ace handled correctly.

---

## Task 12: Fixtures and Integration Tests

**Goal:** Load all fixtures, run integration tests, measure coverage.

**Satisfies:** Requirement 14 (test coverage and quality gates)

**Files:**
- `src/engine/__fixtures__/melds.json` (from Task 4)
- `src/engine/__fixtures__/declarations.json` (from Task 6)
- `src/engine/integration.test.ts`

**Steps:**

1. Write integration tests in `integration.test.ts`:
   - Full game simulation: create state, apply actions, verify final state
   - Test replay determinism: same seed + actions = same result
   - Test turn cap: verify "draw" outcome after MAX_TURNS
   - Property test: valid hand construction
     - Construct melds of sizes [3,3,3,4] (at least 1 pure sequence, at least 2 sequences total)
     - Sample cards from 106-card pool without replacement (not random 13-card draws)
     - Assert `deadwood === 0` and `canDeclare(arrangeHand(...))`

2. Measure coverage:
   - Run `pnpm test --coverage`
   - Verify >= 90% line and branch coverage on `src/engine`

3. Verify quality gates:
   - `pnpm typecheck` passes
   - `pnpm lint` passes
   - `pnpm test` passes

**Done when:**
- All integration tests pass.
- Coverage >= 90%.
- All quality gates pass.

---

## Task 13: Engine README

**Goal:** Document the public API with examples.

**Satisfies:** Definition of Done

**Files:**
- `src/engine/README.md`

**Steps:**

1. Create `README.md` with:
   - Overview paragraph
   - Public API list with function signatures
   - One example per function
   - Link to `rummy-rules.md` for rule details

**Done when:**
- README is clear and complete.
- Every public function has an example.

---

## Definition of Done Checklist

- [ ] All 15 requirements have passing tests
- [ ] `pnpm typecheck` passes (no errors, strict mode)
- [ ] `pnpm lint` passes (ESLint rules enforced)
- [ ] `pnpm test` passes (all tests green)
- [ ] Coverage >= 90% on `src/engine`
- [ ] `src/engine/README.md` exists with function signatures and examples
- [ ] No user-facing strings in `src/engine`
- [ ] All constants imported from `constants.ts`
- [ ] No `Math.random`, `Date.now`, or React/Next.js imports in `src/engine`
