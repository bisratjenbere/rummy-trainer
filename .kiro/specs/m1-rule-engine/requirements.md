# Requirements Document: Milestone 1, Headless Rule Engine

## Introduction

Build the pure TypeScript rule engine for the 13-Card Rummy (3+3+3+4) Strategy Trainer. No UI, no AI, no coach, no i18n in this milestone. Everything is deterministic and unit-tested so later milestones can rely on it.

All rule definitions, fixtures and constants come from the steering file:
#[[file:.kiro/steering/rummy-rules.md]]

If this document and `rummy-rules.md` disagree, `rummy-rules.md` wins.

**Location:** `src/engine/`. **Stack:** TypeScript (strict), Vitest, fast-check.

**Public API (names fixed so later milestones can import them):**
`createDecks`, `applyWildRank`, `createRng`, `shuffle`, `isPureSequence`, `isImpureSequence`, `isSet`, `classifyMeld`, `evaluateDeclaration`, `canDeclare`, `deadwood`, `handScore`, `bestPartition`, `bestDiscard`, `arrangeHand`, `scoreRound`, `reduce`, `createInitialState`, `sequenceOuts`, `countOuts`, `liveOuts`, `isNearSameSuit`, `isSameRankOtherSuit`.

**Out of scope:** UI, AI opponent, X-Ray Coach, drills, translations. Error and reason values are codes, never display strings.

---

## Requirements

### Requirement 1: Card model and decks

**User Story:** As a developer, I want a complete, correctly valued 106-card set, so that every later feature works on trustworthy cards.

#### Acceptance Criteria

1. WHEN `createDecks()` is called THEN the system SHALL return exactly 106 cards: 52 suited cards and 1 printed joker for each of `deck1` and `deck2`.
2. WHEN cards are created THEN the system SHALL give each a unique id in the format `deck{1|2}_{suit}_{rank}` (jokers: `deck{1|2}_joker_0`).
3. WHEN a card has rank A, K, Q, J or 10 THEN the system SHALL set `points` to 10; WHEN rank is 2-9 THEN `points` SHALL equal the rank.
4. WHEN a card is a printed joker THEN the system SHALL set `suit: "joker"`, `rank: 0`, `isPrintedJoker: true`, `points: 0`.
5. WHEN `applyWildRank(cards, wildRank)` is called THEN the system SHALL set `isWildJoker: true` and `points: 0` on every non-printed card whose rank equals `wildRank`, and `isWildJoker: false` with normal points on all others.
6. IF `wildRank` is not an integer from 1 to 13 THEN the system SHALL throw a `RangeError`.
7. THE system SHALL treat card objects as immutable; no engine function SHALL mutate its inputs.

### Requirement 2: Deterministic randomness

**User Story:** As a developer, I want every shuffle to be reproducible, so that I can replay a bug or a drill exactly.

#### Acceptance Criteria

1. WHEN `createRng(seed)` is called twice with the same seed THEN the system SHALL produce identical number sequences.
2. WHEN `shuffle(cards, rng)` is called THEN the system SHALL return a new array containing exactly the same cards (a permutation) and SHALL leave the input unchanged.
3. WHEN the same seed is used for two shuffles of the same cards THEN the system SHALL return the same order.
4. THE engine SHALL NOT use `Math.random`, `Date.now` or `new Date()` anywhere in `src/engine`; this SHALL be enforced by a lint rule.

### Requirement 3: Pure sequence validation

**User Story:** As a player, I want pure sequences recognised exactly, so that the game protects me from the 80-point penalty and teaches me what "pure" means.

#### Acceptance Criteria

1. WHEN `isPureSequence(cards)` receives 3 or 4 same-suit natural cards with strictly consecutive ranks THEN the system SHALL return `true`.
2. WHEN the group is `AS 2S 3S`, `AH 2H 3H 4H`, `QD KD AD` or `JC QC KC AC` THEN the system SHALL return `true` (Ace low or high).
3. WHEN the group is `KS AS 2S` or `QS KS AS 2S` THEN the system SHALL return `false` (no wrap-around).
4. WHEN a group contains a printed joker THEN the system SHALL return `false`.
5. WHEN a wild-rank card sits in its own natural position (e.g. `6H 7H 8H`, wild rank 7) THEN the system SHALL return `true`.
6. WHEN a wild-rank card would have to substitute for another card THEN the system SHALL return `false`.
7. IF the size is not 3 or 4, suits are mixed, a rank repeats, or a card id repeats THEN the system SHALL return `false`.
8. WHEN the input cards are reordered THEN the system SHALL return the same result.
9. THE validator SHALL try all natural/joker assignments of wild-rank cards internally (max 16), accepting only assignments where all wild-rank cards play naturally.

### Requirement 4: Impure sequence validation

**User Story:** As a player, I want jokers to fill gaps in sequences correctly, so that I can see which groups are legal.

#### Acceptance Criteria

1. WHEN `isImpureSequence(cards)` receives a group that is a valid sequence only because one or more jokers substitute THEN the system SHALL return `true`.
2. WHEN the group is a valid pure sequence THEN `isImpureSequence` SHALL return `false` (the two checks are mutually exclusive).
3. WHEN the non-joker cards share a suit, have distinct ranks and fit a span of at most the group size (trying Ace as 1, then 14) THEN the system SHALL return `true`.
4. WHEN a joker could be placed at either end (e.g. `KH AH JK` as Q-K-A, `AH JK 3H`) THEN the system SHALL return `true`.
5. WHEN the group needs a wrap (e.g. `KH JK 2H`) THEN the system SHALL return `false`.
6. WHEN a wild-rank card is not natural in the group THEN the system SHALL treat it as a joker (`6H 7D 8H`, wild 7, is impure; `6H 7D 9H`, wild 7, is invalid).
7. IF the group has no natural card (fewer than `MIN_NATURAL_CARDS`) THEN the system SHALL return `false`.
8. THE validator SHALL try all natural/joker assignments of wild-rank cards internally (max 16).

### Requirement 5: Set validation

**User Story:** As a player, I want sets validated with distinct suits, so that duplicate-suit mistakes are caught.

#### Acceptance Criteria

1. WHEN `isSet(cards)` receives 3 or 4 cards whose non-joker members share one rank and have distinct suits THEN the system SHALL return `true`.
2. WHEN a group contains jokers filling the remaining places THEN the system SHALL still return `true` (`9H 9S JK`).
3. WHEN two natural cards share a suit (`9H 9H 9S`, from two decks) THEN the system SHALL return `false`.
4. WHEN natural ranks differ THEN the system SHALL return `false`.
5. WHEN all cards are wild-rank natural cards of distinct suits (`7H 7S 7D`, wild 7) THEN the system SHALL return `true`.
6. WHEN a wild-rank card substitutes in a set (`9H 9S 7D`, wild 7) THEN the system SHALL return `true`.
7. IF the size is not 3 or 4 or there is no natural card THEN the system SHALL return `false`.
8. THE validator SHALL try all natural/joker assignments of wild-rank cards internally (max 16).

### Requirement 6: Meld classification

**User Story:** As a developer, I want one function that labels any group, so that the coach and the declaration check never disagree.

#### Acceptance Criteria

1. WHEN `classifyMeld(cards, wildRank)` is called THEN the system SHALL return `{ kind, naturalCount, jokerCount }` with `kind` one of `PURE_SEQUENCE`, `IMPURE_SEQUENCE`, `SET`, `INVALID`.
2. WHEN a group qualifies as more than one kind THEN the system SHALL apply the precedence `PURE_SEQUENCE` > `IMPURE_SEQUENCE` > `SET` (`9H JK JK` is `IMPURE_SEQUENCE`).
3. THE system SHALL return the correct `kind` for every row of the fixture table in `rummy-rules.md` section 2.6, loaded from `src/engine/__fixtures__/melds.json`.

### Requirement 7: Declaration validation

**User Story:** As a player, I want to know exactly why a declaration fails, so that a wrong show teaches me instead of just punishing me.

#### Acceptance Criteria

1. WHEN `evaluateDeclaration(slots, wildRank)` is called THEN the system SHALL return `{ valid: true }` or `{ valid: false, reasons: Reason[] }`.
2. WHEN slot sizes are not exactly `[3,3,3,4]` THEN the system SHALL return only `WRONG_SLOT_SIZES`.
3. WHEN any slot is not a valid meld THEN the system SHALL include `INVALID_MELD` with that slot's index for each such slot.
4. WHEN no slot is a pure sequence THEN the system SHALL include `NO_PURE_SEQUENCE`.
5. WHEN fewer than two slots are sequences (pure or impure) THEN the system SHALL include `NEED_SECOND_SEQUENCE`.
6. WHEN all conditions pass THEN the system SHALL return `{ valid: true }`.
7. THE function `canDeclare(slots, wildRank)` SHALL return `evaluateDeclaration(...).valid`.
8. THE system SHALL reproduce every row of the declaration table in `rummy-rules.md` section 3.

### Requirement 8: Deadwood and best partition

**User Story:** As a developer, I want the optimal grouping of any hand, so that the AI and the coach both measure "distance to win" the same way.

#### Acceptance Criteria

1. WHEN `bestPartition(cards, wildRank)` is called with 13 or 14 cards THEN the system SHALL sort cards by id first, then return `{ melds, deadwoodCards, deadwood }` using the countable-meld-set rule in `rummy-rules.md` section 4.
2. WHEN no pure sequence can be formed THEN the system SHALL return empty melds and deadwood equal to the sum of all card points.
3. WHEN a hand has one pure sequence plus sets but no second sequence THEN the system SHALL NOT count the sets as melds.
4. WHEN `deadwood(cards, wildRank)` is called THEN the system SHALL return the same number as `bestPartition(...).deadwood`, uncapped.
5. WHEN `handScore(cards, wildRank)` is called THEN the system SHALL return `min(80, deadwood)`.
6. WHEN `bestDiscard(cards14, wildRank)` is called THEN the system SHALL sort cards by id first, return `{ card, deadwood, partition, rest }` where card's removal gives the lowest deadwood; if no countable partition exists, deadwood = total points minus card's points; ties SHALL go to the higher-point card, then to the lower card id so results are deterministic.
7. WHEN a 13-card hand has deadwood 0 THEN the system SHALL return melds of sizes 3, 3, 3 and 4.
8. WHEN `bestPartition` is called multiple times with the same cards in different order THEN the system SHALL return the same partition (input-order independence).

### Requirement 9: Round scoring

**User Story:** As a player, I want the 80-point penalty applied consistently, so that I learn the cost of a wrong declaration.

#### Acceptance Criteria

1. WHEN a declaration is valid THEN `scoreRound` SHALL take `declarer: Player` and give the declarer 0 and the opponent `handScore(opponent hand)`.
2. WHEN a declaration is invalid THEN `scoreRound` SHALL give the declarer 80 and the opponent 0.
3. WHEN `scoreRound` returns THEN the system SHALL include the declaration reasons if the declaration failed and the declarer in the result.
4. THE system SHALL never return a hand score above 80.

### Requirement 10: Smart auto-group

**User Story:** As a player, I want one tap to sort my hand into the best 3+3+3+4 layout, so that I can focus on decisions instead of sorting.

#### Acceptance Criteria

1. WHEN `arrangeHand(cards, wildRank)` is called with 13 cards THEN the system SHALL sort cards by id first, return slots of sizes `[3,3,3,4]` with 4-melds in slot 3, 3-melds in slots 0-2, and remaining slots filled with deadwood deterministically.
2. WHEN called with 14 cards THEN the system SHALL return the 13-card slots plus a `drawnCard` equal to `bestDiscard(...).card`.
3. WHEN the hand can be declared THEN `canDeclare` on the returned slots SHALL be `true`.
4. THE system SHALL return the same arrangement for the same cards regardless of input order.

### Requirement 11: Game state and reducer

**User Story:** As a developer, I want a pure reducer that implements the turn flow, so that any UI framework can drive the game.

#### Acceptance Criteria

1. WHEN `createInitialState(seed, options?)` is called THEN the system SHALL shuffle with `createRng(seed)`, choose `wildRank = 1 + floor(rng.next() * 13)` from same rng unless provided in options, deal 13 cards to humanSlots (sizes [3,3,3,4]), 13 to aiHand (flat), place one card on discard pile (stock has 79), set `phase: "DRAW"`, `turnCount: 1`, `currentPlayer: "human"`.
2. WHEN `reduce(state, DRAW_DECK)` or `DRAW_DISCARD` is applied in `DRAW` phase for `currentPlayer` THEN the system SHALL move the card into `drawnCard` and set `phase: "DISCARD"`.
3. WHEN `SWAP(a, b)` is applied in `DISCARD` phase THEN the system SHALL exchange the two positions (slot cards or `drawnCard`).
4. WHEN `DISCARD { cardId? }` is applied THEN the system SHALL move the specified card (or `drawnCard` if no cardId) to the top of the discard pile; if a hand card is discarded, `drawnCard` takes its place; then pass the turn and increment `turnCount` after AI discard.
5. WHEN `DECLARE { cardId? }` is applied THEN the system SHALL compute finishing hand = (hand + drawnCard) minus finishing card; for human, apply DISCARD replacement rule to slots and evaluate slots as arranged; for AI, evaluate `arrangeHand(finishing hand).slots`; call `scoreRound` with `declarer = currentPlayer`, and set `phase: "GAME_OVER"` with `result`.
6. IF an action is illegal for the current phase or player THEN the system SHALL return `{ ok: false, error: EngineErrorCode }` and leave the state unchanged, without throwing.
7. WHEN the stock is empty and discard pile has ≤ 1 card THEN the system SHALL end the round as a `DRAW` and score both sides with `handScore`.
8. WHEN the stock is empty and discard pile has > 1 card THEN the system SHALL reshuffle all discards except the top card using seed `seed + reshuffleCount`.
9. THE system SHALL keep exactly 106 distinct cards across stock, discard pile, both hands and `drawnCard` at all times.
10. WHEN the same seed and the same action list are replayed THEN the system SHALL reach an identical state.
11. WHEN `turnCount` exceeds `MAX_TURNS` THEN the system SHALL end the round as a `DRAW` and score both sides with `handScore`.
12. WHEN an AI-seat action includes `reason?: string` THEN the system SHALL append a `TellEvent` to `aiTellLog`.

### Requirement 12: Pattern primitives

**User Story:** As a developer, I want the out-counting maths in the engine, so that the coach in Milestone 3 does not reinvent it.

#### Acceptance Criteria

1. WHEN `sequenceOuts(cardA, cardB)` is called with a same-suit consecutive pair THEN the system SHALL return the deck-1 copy of distinct completing cards per `rummy-rules.md` section 6 (`5H 6H` gives deck1_hearts_4, deck1_hearts_7; `AH 2H` gives deck1_hearts_3; `KH AH` gives deck1_hearts_12; `2H 3H` gives deck1_hearts_1, deck1_hearts_4; `QH KH` gives deck1_hearts_11, deck1_hearts_1).
2. WHEN `countOuts(hand)` finds same-suit consecutive pairs THEN the system SHALL classify as open-ended (2 outs) or edge (1 out), ignoring printed jokers and wild-rank cards, and detect triangles (open-ended pair + different-suit third card of rank r or r+1) with exactly 4 outs; triangle pairs also appear in openEndedPairs; matching by suit+rank.
3. WHEN `liveOuts(outs, visibleCards)` is called THEN the system SHALL return `{ cards, copies }`, where `copies` is the sum over out cards of `max(0, 2 - visible copies)` and `cards` is the number of distinct out cards with at least one unseen copy; matching by suit+rank.
2. WHEN `countOuts(hand)` finds an open-ended pair plus a different-suit third card of rank r or r+1 THEN the system SHALL report a Triangle with exactly 4 outs.
3. WHEN `liveOuts(outs, visibleCards)` is called THEN the system SHALL return `{ cards, copies }`, where `copies` is the sum over out cards of `max(0, 2 - visible copies)` and `cards` is the number of distinct out cards with at least one unseen copy.
4. WHEN `isNearSameSuit(a, b, maxDistance)` is called THEN the system SHALL return `true` for same-suit cards whose rank distance is at most `maxDistance` (Ace counts as 1 or 14, the smaller distance wins; an identical card has distance 0) and `false` for jokers or different suits; `isSameRankOtherSuit(a, b)` SHALL return `true` only for equal ranks in different suits.
5. THE primitives SHALL return card identities and counts only, never display text.

### Requirement 13: Purity and architecture

**User Story:** As a maintainer, I want the engine isolated, so that the UI, AI and coach can evolve without breaking the rules.

#### Acceptance Criteria

1. THE `src/engine` folder SHALL NOT import from `react`, `next`, any DOM API, `src/ai`, `src/coach`, `src/components` or `src/app`; this SHALL be enforced by an ESLint `no-restricted-imports` rule.
2. THE project SHALL compile with `strict: true` and `noUncheckedIndexedAccess: true` and contain no `any`.
3. THE constants in `rummy-rules.md` section 7 SHALL be defined once in `src/engine/constants.ts` and imported everywhere else.

### Requirement 14: Test coverage and quality gates

**User Story:** As a maintainer, I want strong tests before any UI exists, so that I can trust every later milestone.

#### Acceptance Criteria

1. THE project SHALL include example-based tests for every fixture row in `rummy-rules.md` sections 2.6 and 3.
2. THE project SHALL include these fast-check property tests:
   - validity of a group never changes when its cards are reordered;
   - `shuffle` is always a permutation and is reproducible for a given seed;
   - any hand built from generated valid melds has deadwood 0 and `canDeclare(arrangeHand(...))` is `true`;
   - `deadwood` never exceeds the sum of card points;
   - removing the card chosen by `bestDiscard` never leaves higher deadwood than removing any other single card;
   - replaying a recorded action list from a seed always gives the same final state.
3. THE project SHALL reach at least 90% line and branch coverage on `src/engine`.
4. WHEN `pnpm typecheck`, `pnpm lint` and `pnpm test` are run THEN all three SHALL pass with no errors.

### Requirement 15: Performance

**User Story:** As a player, I want instant responses, so that the AI and the coach never make the game feel slow.

#### Acceptance Criteria

1. WHEN `bestPartition` runs on a 14-card hand THEN the system SHOULD complete in under 50 ms on a typical development machine.
2. WHEN `bestDiscard` runs on a 14-card hand THEN the system SHOULD complete in under 100 ms.
3. THE implementation SHOULD enumerate valid 3- and 4-card melds once and search disjoint combinations with bitmasks, rather than re-validating inside the search loop.

---

## Definition of Done

- All 15 requirements have passing tests.
- `typecheck`, `lint` and `test` pass; coverage is at least 90% on `src/engine`.
- `src/engine/README.md` lists each public function with its signature and one example.
- No file in `src/engine` contains user-facing text.
