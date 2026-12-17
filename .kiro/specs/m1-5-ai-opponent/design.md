# M1.5 AI Opponent: Design

## Overview

The AI opponent is a pure, deterministic decision engine that imports only from `src/engine`. It operates on an `AiView` type that enforces the information barrier, uses the engine's existing meld/deadwood functions, and applies profile-based heuristics to balance deadwood minimisation with card-reading safety.

Three difficulty profiles (EASY, NORMAL, HARD) adjust pick thresholds, feed/safe penalties, and mistake rates. The AI appends `TellEvent` entries to `state.aiState.tellLog` and drives the engine through `reduce()` actions.

---

## 1. Architecture

### 1.1 Module Structure

```
src/ai/
  types.ts           AiView, DrawDecision, DiscardDecision, AiProfile, DrawReason, DiscardReason
  profiles.ts        AI_PROFILES (EASY, NORMAL, HARD)
  build-view.ts      buildAiView(state, side)
  decide-draw.ts     decideDraw(view, profile)
  decide-discard.ts  decideDiscard(view, profile, rng)
  play-turn.ts       playAiTurn(state, side, profile, rng)
  simulation.ts      runAiVsAi(seedStart, count, profileA, profileB)
  comparator.ts      compareScoredOptions(a, b)
  __tests__/
    fixtures.test.ts         9 fixtures from ai-opponent.md
    properties.test.ts       determinism, hand order, rng discipline
    information-leak.test.ts 100 random states, Object.keys, lint ban check
    simulation.test.ts       AI-vs-AI harness, golden games, stats, 100 games in pnpm test, 1000 in pnpm test:sim
    performance.test.ts      150 ms per move
```

### 1.2 Imports

- `src/ai` imports only from `src/engine` (cards, validate, deadwood, partition, arrange, declaration, classify, discard-options, proximity, reducer, constants, types, utils).
- `src/ai` **never** reimplements meld logic, deadwood logic, or declaration rules.
- `src/ai/decide-draw.ts` and `src/ai/decide-discard.ts` **must not** import `GameState` type (enforced by lint rule, no eslint-disable comments allowed).

### 1.3 Information Barrier

The `AiView` type has no field for the opponent's hand, opponent's drawnCard, or the stock order. `buildAiView` extracts only observable fields:

```ts
interface AiView {
  readonly hand: Card[];                                 // sorted by compareCardIds
  readonly discardPile: readonly Card[];
  readonly opponentDiscardedHistory: readonly string[];  // card ids
  readonly opponentPickedFromDiscardHistory: readonly string[]; // card ids
  readonly wildRank: number;
  readonly turnCount: number;
  readonly stockCount: number;
}
```

All AI functions accept `AiView` as input, not the full `GameState`, so accidental information leaks are caught by TypeScript and the lint rule.

---

## 2. buildAiView

**Function:** `buildAiView(state: GameState, side: Player): AiView`

**Algorithm:**

1. Determine `hand`:
   - If `side === 'ai'`:
     - If `state.phase === 'DISCARD'`, `hand = state.aiHand.concat([state.drawnCard!])`.
     - Otherwise, `hand = state.aiHand`.
   - If `side === 'human'`:
     - `flat = state.humanSlots.flat()`.
     - If `state.drawnCard !== null`, `hand = flat.concat([state.drawnCard])`.
     - Otherwise, `hand = flat`.
   - Sort `hand` by `compareCardIds`.

2. Determine opponent histories:
   - If `side === 'ai'`, opponent is human: use `state.humanDiscardedHistory` and `state.humanPickedFromDiscardHistory`.
   - If `side === 'human'`, opponent is AI: use the AI's discarded/picked histories (not yet stored in M1; add `aiDiscardedHistory` and `aiPickedFromDiscardHistory` to `GameState` or extract from `tellLog`).

3. Return:
```ts
{
  hand: sortedHand,
  discardPile: state.discardPile,
  opponentDiscardedHistory,
  opponentPickedFromDiscardHistory,
  wildRank: state.wildRank,
  turnCount: state.turnCount,
  stockCount: state.stock.length,
}
```

**Edge cases:**
- If `state.phase === 'DRAW'` and `side === 'ai'`, hand is 13 cards.
- If `state.phase === 'DISCARD'` and `side === 'ai'`, hand is 14 cards.
- For the human seat, `humanSlots` may have 13 or 14 cards total (depending on drawnCard).

---

## 3. Draw Decision Algorithm

**Function:** `decideDraw(view: AiView, profile: AiProfile): DrawDecision`

**Inputs:**
- `view.hand` (13 cards, sorted)
- `view.discardPile` (top card = `discardPile[discardPile.length - 1]`)
- `view.wildRank`
- `profile.pickThreshold`

**Algorithm:**

1. Compute `current = deadwood(hand13, wildRank)`.
2. Compute `hadPure`: `bestPartition(hand13, wildRank).melds.some(meld => classifyMeld(meld, wildRank).kind === 'PURE_SEQUENCE')`.
3. Simulate drawing the top discard: `topDiscard = view.discardPile[view.discardPile.length - 1]`, `sim = bestDiscard(hand13.concat([topDiscard]), wildRank)`.
4. Compute `gain = current - sim.deadwood`.
5. Compute `winsNow`: `sim.deadwood === 0 && evaluateDeclaration(arrangeHand(sim.rest, wildRank).slots, wildRank).valid`.
6. Compute `completesPure`: `!hadPure && sim.partition.melds.some(meld => classifyMeld(meld, wildRank).kind === 'PURE_SEQUENCE')`.
7. If `winsNow`, return `{ source: 'DISCARD', reason: 'WINS_NOW' }`.
8. If `completesPure`, return `{ source: 'DISCARD', reason: 'COMPLETES_PURE' }`.
9. If `gain >= profile.pickThreshold`, return `{ source: 'DISCARD', reason: 'DEADWOOD_REDUCTION' }`.
10. Otherwise, return `{ source: 'STOCK', reason: 'DRAW_DECK' }`.

**Edge cases:**
- Empty discard pile: return `{ source: 'STOCK', reason: 'DRAW_DECK' }` (cannot pick).
- Already have a pure sequence and gain is 9 with NORMAL profile: draw stock (threshold not met).

**Performance:** Dominated by `bestDiscard` (which calls `bestPartition` 14 times). Expected time < 50 ms per call (M1 audit: `bestDiscard` averages 30 ms).

---

## 4. Discard Decision Algorithm

**Function:** `decideDiscard(view: AiView, profile: AiProfile, rng: Rng): DiscardDecision`

**Inputs:**
- `view.hand` (14 cards, sorted)
- `view.opponentPickedFromDiscardHistory` (card ids)
- `view.opponentDiscardedHistory` (card ids)
- `view.wildRank`
- `profile.feedPenalty`, `profile.safeBonus`, `profile.mistakeRate`
- `rng`

**Algorithm:**

### RNG Discipline

1. **Call `rng.next()` exactly once at the very start, on every path.**
   - `const rngValue = rng.next();`
   - Store this value. Use it only if `profile.mistakeRate > 0` after scoring is complete.

### Step 1: Declare check

2. Call `options = discardOptions(view.hand, view.wildRank)` once.
3. For each `option` where `option.deadwood === 0`:
   - Call `arranged = arrangeHand(option.rest, view.wildRank)`.
   - Call `result = evaluateDeclaration(arranged.slots, view.wildRank)`.
   - If `result.valid`, record `{ option, points: option.points }`.
4. If any valid declarations exist, pick the one with the highest `points` (ties: lowest `option.card.id`), and return `{ action: 'DECLARE', cardId: option.card.id, reason: 'DECLARE' }`.

### Step 2: Score candidates

5. Build a card lookup map: `cardMap = new Map(view.hand.map(c => [c.id, c]))` (or use `discardPile` to look up opponent history card ids).
6. For each `option` in `options`:
   - Compute `feedRisk`:
     - For each card id in `view.opponentPickedFromDiscardHistory`, look up the card.
     - If any picked card `p` satisfies `isNearSameSuit(option.card, p, 2) || isSameRankOtherSuit(option.card, p)`, then `feedRisk = 1`.
     - Otherwise `feedRisk = 0`.
   - Compute `safe`:
     - Let `recentIds = view.opponentDiscardedHistory.slice(-3)` (last 3 entries).
     - For each card id in `recentIds`, look up the card.
     - If any recent card `d` satisfies `isNearSameSuit(option.card, d, 2)`, then `safe = 1`.
     - Otherwise `safe = 0`.
   - Compute `score = option.deadwood + profile.feedPenalty * feedRisk - profile.safeBonus * safe`.
   - Record `{ option, score, feedRisk, safe }`.

### Step 3: Choose

7. Sort scored candidates by: `score` asc, then `option.points` desc, then `option.neighbourCount` asc, then `option.card.id` asc (use the `compareScoredOptions` comparator).
8. The best candidate is `candidates[0]`.
9. If `profile.mistakeRate > 0` and `rngValue < profile.mistakeRate` and `candidates.length >= 2`, pick `candidates[1]` instead, reason `'MISTAKE'`.

### Step 4: Reason code

10. If reason is already `'MISTAKE'`, return `{ action: 'DISCARD', cardId: final.option.card.id, reason: 'MISTAKE' }`.
11. Otherwise, compute baseline candidates: same scoring with `feedPenalty = 0` and `safeBonus = 0`. Sort baseline using the same comparator. Let `baselineChoice = baseline[0]`.
12. If `final.option.card.id !== baselineChoice.option.card.id`:
    - If `baselineChoice.feedRisk === 1`, reason is `'FEED_AVOIDED'`.
    - Otherwise reason is `'SAFE_DUMP'`.
13. Else if `isolated(final.option.card, view.hand, view.wildRank) && final.option.points >= 10`, reason is `'ISOLATED_HIGH_DUMP'`.
14. Otherwise reason is `'MIN_DEADWOOD'`.

Return `{ action: 'DISCARD', cardId: final.option.card.id, reason }`.

### 4.1 Discard Comparator

`compareScoredOptions(a: ScoredOption, b: ScoredOption): number`

Scored options have fields: `{ option: DiscardOption, score: number, feedRisk: number, safe: number }`.

Sort order:
1. Lower `score` first.
2. If tied, higher `option.points` first.
3. If tied, lower `option.neighbourCount` first.
4. If tied, lower `option.card.id` first (lexicographic).

This comparator is unit-tested to ensure it never returns 0 for distinct cards (card ids are unique).

**Edge cases:**
- If `opponentDiscardedHistory.length < 3`, `recentIds` is the entire history (0-2 entries).
- If `opponentPickedFromDiscardHistory` is empty, `feedRisk` is always 0.
- If a card id in opponent history is not found in the card lookup, skip it (should never happen in a valid game).

---

## 5. Tell Events

**Type (defined in `src/engine/types.ts`):**

```ts
export interface TellEvent {
  readonly turn: number;
  readonly type: TellEventType;
  readonly cardId: string;
  readonly reason: string;
  readonly reasonVisible: boolean;
}
```

**DrawReason and DiscardReason (defined in `src/ai/types.ts`):**

```ts
export type DrawReason = 'WINS_NOW' | 'COMPLETES_PURE' | 'DEADWOOD_REDUCTION' | 'DRAW_DECK';
export type DiscardReason = 'MIN_DEADWOOD' | 'ISOLATED_HIGH_DUMP' | 'FEED_AVOIDED' | 'SAFE_DUMP' | 'DECLARE' | 'MISTAKE';
```

**Integration:**

- `playAiTurn` appends tell events to `state.aiState.tellLog`.
- `TellEvent.turn` is set to `state.turnCount` **before** the action is applied.
- When the AI draws from the discard pile, append `{ turn: state.turnCount, type: 'PICK', cardId: topDiscard.id, reason: drawDecision.reason, reasonVisible: false }`.
- When the AI discards, append `{ turn: state.turnCount, type: 'DISCARD', cardId: discardDecision.cardId, reason: discardDecision.reason, reasonVisible: false }`.
- When the AI declares, append `{ turn: state.turnCount, type: 'DECLARE', cardId: discardDecision.cardId, reason: 'DECLARE', reasonVisible: false }`.

The UI can toggle `reasonVisible` for training wheels or post-game review.

---

## 6. Play Turn Integration

**Function:** `playAiTurn(state: GameState, side: Player, profile: AiProfile, rng: Rng): GameState`

**Algorithm:**

1. Validate: `state.result === null` (game not over).
2. Build `view = buildAiView(state, side)`.
3. Call `drawDecision = decideDraw(view, profile)`.
4. Store `turnBeforeAction = state.turnCount`.
5. If `drawDecision.source === 'DISCARD'`:
   - Apply `newState = reduce(state, { type: 'DRAW_DISCARD', reason: drawDecision.reason })`.
   - If `newState.ok === false`, throw `Error('AI draw action failed: ' + newState.error)`.
   - Append `{ turn: turnBeforeAction, type: 'PICK', cardId: topDiscard.id, reason: drawDecision.reason, reasonVisible: false }` to `newState.state.aiState.tellLog`.
6. Otherwise:
   - Apply `newState = reduce(state, { type: 'DRAW_DECK', reason: drawDecision.reason })`.
   - If `newState.ok === false`, throw error.
7. Update `view` with the new 14-card hand: `view = buildAiView(newState.state, side)`.
8. Call `discardDecision = decideDiscard(view, profile, rng)`.
9. If `discardDecision.action === 'DECLARE'`:
   - If `side === 'human'`, apply `autoArrange = reduce(newState.state, { type: 'AUTO_ARRANGE' })`. If `autoArrange.ok === false`, throw error. Use `autoArrange.state` as the new state.
   - Apply `declareState = reduce(newState.state, { type: 'DECLARE', cardId: discardDecision.cardId, reason: discardDecision.reason })`.
   - If `declareState.ok === false`, throw error.
   - Append `{ turn: turnBeforeAction, type: 'DECLARE', cardId: discardDecision.cardId, reason: 'DECLARE', reasonVisible: false }` to `declareState.state.aiState.tellLog`.
   - Return `declareState.state`.
10. Otherwise:
    - Apply `discardState = reduce(newState.state, { type: 'DISCARD', cardId: discardDecision.cardId, reason: discardDecision.reason })`.
    - If `discardState.ok === false`, throw error.
    - Append `{ turn: turnBeforeAction, type: 'DISCARD', cardId: discardDecision.cardId, reason: discardDecision.reason, reasonVisible: false }` to `discardState.state.aiState.tellLog`.
    - Return `discardState.state`.

**Edge cases:**
- If any `reduce()` call returns `{ ok: false }`, throw an error (should never happen with correct AI logic).
- If `discardDecision` returns `DECLARE` but the declaration is invalid, the reducer will catch it and return an error (AI logic must ensure this never happens).

---

## 7. Difficulty Profiles

**Type:**

```ts
interface AiProfile {
  name: string;
  pickThreshold: number;
  feedPenalty: number;
  safeBonus: number;
  mistakeRate: number;
}
```

**Export:**

```ts
export const AI_PROFILES = {
  EASY: { name: 'Easy', pickThreshold: 15, feedPenalty: 0, safeBonus: 0, mistakeRate: 0.15 },
  NORMAL: { name: 'Normal', pickThreshold: 10, feedPenalty: 5, safeBonus: 2, mistakeRate: 0 },
  HARD: { name: 'Hard', pickThreshold: 8, feedPenalty: 8, safeBonus: 3, mistakeRate: 0 },
} as const;
```

**Default:** NORMAL.

---

## 8. AI-vs-AI Simulation

**Function:** `runAiVsAi(seedStart: number, count: number, profileA: AiProfile, profileB: AiProfile): SimStats`

**Algorithm:**

1. For each seed from `seedStart` to `seedStart + count - 1`:
   - Call `state = createInitialState(seed)`.
   - Assign `profileA` to the human seat, `profileB` to the AI seat.
   - Run the game loop:
     - If `state.result !== null`, record the result and break.
     - If `state.turnCount > MAX_TURNS`, record a draw and break (the reducer should handle this, but check explicitly).
     - Determine which profile to use: `profile = state.currentPlayer === 'human' ? profileA : profileB`.
     - Determine which side: `side = state.currentPlayer`.
     - Create `rng = createRng(seed + state.turnCount)`.
     - Call `state = playAiTurn(state, side, profile, rng)`.
     - If `playAiTurn` throws an error, fail the test with the error message.
   - Validate: no illegal actions (all `reduce()` calls returned `{ ok: true }`), no invalid declarations by the AI.
2. Aggregate stats:
   - `gamesPlayed = count`
   - `avgTurnCount = sum(turnCounts) / count`
   - `winRateByProfileA = count(winner === 'human') / count`
   - `winRateByProfileB = count(winner === 'ai') / count`
   - `drawRate = count(winner === 'draw') / count`
   - `pickupRate = sum(pickups) / sum(totalDraws)` (count PICK events in tellLog)
3. Assert: `drawRate <= 0.20` (tripwire).
4. Return stats.

**Golden games:**

Record 10 NORMAL-vs-NORMAL games with seeds 1000-1009:
- Final turn count
- Winner (`'human'`, `'ai'`, or `'draw'`)
- Scores
- Hash of the action list (use a simple checksum of action types and card ids from the tellLog)

On first run, write these values to a JSON file (e.g., `src/ai/__tests__/fixtures/golden-games.json`). Commit after review. In subsequent runs, assert the recorded values match.

---

## 9. Determinism Rules

### 9.1 Pure Functions

- `decideDraw` and `decideDiscard` have no side effects.
- Same inputs → same outputs (tested with property tests).

### 9.2 Sort First

- All AI functions sort the hand by `compareCardIds` before any loop.
- Never depend on array order, object key order, Map/Set iteration order.

### 9.3 Integer Scores

- All scores are whole numbers.
- `deadwoodAfter` is an integer (sum of card points).
- `feedPenalty`, `safeBonus`, `feedRisk`, and `safe` are integers.
- No floating-point comparisons except the single `rng.next()` call for `mistakeRate`.

### 9.4 RNG Discipline

- `decideDiscard` calls `rng.next()` exactly once per call, at the very start, on every path (including declare).
- The call happens before any logic, stored as `rngValue`.
- The value is used only if `mistakeRate > 0` after scoring is complete.
- This keeps later random numbers identical when the profile changes (seed discipline).

### 9.5 Total Order

- `compareScoredOptions` defines a strict total order.
- No two distinct cards ever compare equal (card ids are unique).
- Tested: `compare(a, b) === -compare(b, a)` and `compare(a, a) === 0` for all candidates.

---

## 10. Testing Strategy

### 10.1 Fixtures (9 from ai-opponent.md)

- Test each fixture with the exact hand, discard pile, opponent history, and wild rank specified.
- Assert the exact `source`/`action`, `cardId` (match by suit+rank using `makeCards`), and `reason` returned.

### 10.2 Properties

- **Determinism:** `decideDraw(v, p)` called twice returns identical results.
- **Hand order independence:** shuffling `view.hand` does not change the decision.
- **RNG discipline:** Call `decideDiscard` twice with two separate `Rng` instances created from the same seed. After both calls, call `.next()` on each rng and assert the returned values are identical (proving both advanced by exactly 1 step).

### 10.3 Information Leak

- Generate 100 random game states with fast-check.
- For each state, replace the opponent's hand with a different valid 13-card hand (keeping the same 106 unique cards across both decks).
- Build the AI view before and after.
- Assert: `decideDraw` and `decideDiscard` return the same result.
- Repeat by reordering the stock (which is not in `AiView`).
- **Object.keys test:** Assert `Object.keys(view)` matches exactly `['hand', 'discardPile', 'opponentDiscardedHistory', 'opponentPickedFromDiscardHistory', 'wildRank', 'turnCount', 'stockCount']`.
- **Lint rule:** Assert that `src/ai/decide-draw.ts` and `src/ai/decide-discard.ts` do not contain `import.*GameState` (use a grep test, fail if found, no eslint-disable comments allowed).

### 10.4 Simulation

- Run 100 games in `pnpm test` (default test suite).
- Run 1,000 games in `pnpm test:sim` (tagged `sim`, excluded from default).
- Assert: no illegal actions, no invalid declarations, drawRate <= 20%.
- Record stats (avg turn count, win rates, pickup rate).
- Validate golden games (10 seeds, turn count + winner + scores + hash).

### 10.5 Performance

- Average `decideDraw` over 100 calls: < 50 ms per call.
- Average `decideDiscard` over 100 calls: < 150 ms per call.
- Run 1,000 AI-vs-AI games: time budget set from measured baseline (initial estimate: 60 seconds).

---

## 11. Edge Cases and Error Handling

### 11.1 Empty Discard Pile

- If `view.discardPile.length === 0`, `decideDraw` returns `{ source: 'STOCK', reason: 'DRAW_DECK' }` (cannot pick nothing).

### 11.2 No Valid Declarations

- If none of the 14 candidates produce a valid declaration, proceed to step 2 (score candidates).

### 11.3 Opponent History Lookup

- If a card id in opponent history is not found in the card lookup, skip it (should never happen in a valid game).
- For safety, use a Map lookup with optional chaining.

### 11.4 Stale Wild Flags

- Never trust `card.isWildJoker` or `card.points` flags. The engine functions already recompute these from `wildRank`. The AI simply passes `wildRank` to every engine function.

### 11.5 Turn Cap

- If `state.turnCount > MAX_TURNS`, the reducer ends the game as a draw (handled by the reducer, not the AI).

### 11.6 Human Seat Declare

- When `playAiTurn` is called with `side === 'human'` and `discardDecision.action === 'DECLARE'`, call `reduce({ type: 'AUTO_ARRANGE' })` first to ensure `humanSlots` are arranged correctly.

---

## 12. Differences from Original Brief

1. **Added `WINS_NOW` reason:** The brief's pickup rule did not explicitly handle the case where drawing the top discard wins immediately. Now it's the highest-priority condition.
2. **Reason codes:** The brief did not specify all discard reasons. We added `ISOLATED_HIGH_DUMP`, `FEED_AVOIDED`, `SAFE_DUMP`, `DECLARE`, and `MISTAKE`.
3. **RNG discipline change:** `rng.next()` is called once at the very start of `decideDiscard`, on every path (including declare), to ensure consistent rng state across profiles.
4. **Baseline comparison:** The reason code is computed by comparing the final choice with the baseline (ignoring feed/safe terms), not by checking flags on the chosen card.
5. **Turn cap draw:** The brief did not define what happens if the game exceeds `MAX_TURNS`. The reducer ends it as a draw (both sides score their hand's deadwood).
6. **Information-leak test:** Explicit Object.keys and lint ban tests added to enforce the AiView barrier.
7. **Golden games:** Added to catch unintended AI behaviour changes. Values recorded on first run, committed after review.
8. **No AI_TURN action:** The AI drives the engine through `reduce()` actions (DRAW_DECK, DRAW_DISCARD, DISCARD, DECLARE), not a custom action.
9. **buildAiView in src/ai:** `buildAiView` lives in `src/ai/build-view.ts`, not in `src/engine`, to avoid engine → AI import.
10. **TellEvent.turn semantics:** `turn` is the turnCount **before** the action is applied.
11. **Test separation:** 100 games in `pnpm test`, 1,000 in `pnpm test:sim` (tagged `sim`).

---

## 13. Summary

The AI opponent is a pure, deterministic decision engine with three entry points:
1. `decideDraw` (pick discard pile or draw stock)
2. `decideDiscard` (discard or declare)
3. `playAiTurn` (draw + discard in one atomic step, driving the engine via `reduce()`)

It uses the engine's existing meld/deadwood functions, enforces the information barrier with `AiView`, and supports three difficulty profiles (EASY, NORMAL, HARD). All decisions are reproducible (same seed → same game), and all 9 fixtures from `ai-opponent.md` are captured as tests.

The AI never makes an invalid declaration, never accesses hidden information, and completes moves in under 150 ms. AI-vs-AI simulation validates correctness and reproducibility over 100 games in `pnpm test` and 1,000 games in `pnpm test:sim`.
