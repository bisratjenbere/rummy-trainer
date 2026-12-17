# M1.5 AI Opponent: Tasks

**Prerequisite:** M1-engine-patch must be complete (`discardOptions`, `neighbourCount`, `isolated`, `AUTO_ARRANGE` exported from `src/engine`).

**Branch:** `m1-5-ai-opponent` (new branch from `main` after M1-engine-patch is merged).

**Quality gates:** Every task must pass `pnpm typecheck`, `pnpm lint`, and `pnpm test` before commit.

**Commit rule:** One commit per task, with both implementation and tests, following `git-workflow.md`.

---

## Task 1: Types and Profiles

**Satisfies:** Requirements 1, 4

**Goal:** Define all AI types and export the three difficulty profiles.

### Subtasks

1. Create `src/ai/types.ts`:
   - Export `AiView` with fields: `hand`, `discardPile`, `opponentDiscardedHistory`, `opponentPickedFromDiscardHistory`, `wildRank`, `turnCount`, `stockCount` (all readonly).
   - Export `DrawReason = 'WINS_NOW' | 'COMPLETES_PURE' | 'DEADWOOD_REDUCTION' | 'DRAW_DECK'`.
   - Export `DiscardReason = 'MIN_DEADWOOD' | 'ISOLATED_HIGH_DUMP' | 'FEED_AVOIDED' | 'SAFE_DUMP' | 'DECLARE' | 'MISTAKE'`.
   - Export `DrawDecision = { source: 'STOCK' | 'DISCARD', reason: DrawReason }`.
   - Export `DiscardDecision = { action: 'DISCARD' | 'DECLARE', cardId: string, reason: DiscardReason }`.
   - Export `AiProfile = { name: string, pickThreshold: number, feedPenalty: number, safeBonus: number, mistakeRate: number }`.

2. Create `src/ai/profiles.ts`:
   - Export `AI_PROFILES` with `EASY`, `NORMAL`, `HARD`.
   - Values: EASY `{name: 'Easy', pickThreshold: 15, feedPenalty: 0, safeBonus: 0, mistakeRate: 0.15}`, NORMAL `{name: 'Normal', pickThreshold: 10, feedPenalty: 5, safeBonus: 2, mistakeRate: 0}`, HARD `{name: 'Hard', pickThreshold: 8, feedPenalty: 8, safeBonus: 3, mistakeRate: 0}`.

3. Create `src/ai/__tests__/types.test.ts`:
   - Type-check: `AiView` has no field for opponent hand, opponent drawnCard, or stock order.
   - Profile values: assert exact values for all three profiles.

**Files created:**
- `src/ai/types.ts`
- `src/ai/profiles.ts`
- `src/ai/__tests__/types.test.ts`

**Commit message:**
```
feat(ai): task 1 - types and profiles

Satisfies: Requirements 1, 4

Defines AiView, DrawDecision, DiscardDecision, AiProfile and exports EASY, NORMAL, HARD profiles.
```

---

## Task 2: buildAiView

**Satisfies:** Requirement 1

**Goal:** Implement `buildAiView` to extract observable fields from `GameState`.

### Subtasks

1. Create `src/ai/build-view.ts`:
   - Export `buildAiView(state: GameState, side: Player): AiView`.
   - Algorithm as specified in `design.md` section 2.
   - For the AI seat: `hand = aiHand + drawnCard (if DISCARD phase)`, sorted by `compareCardIds`.
   - For the human seat: `hand = humanSlots.flat() + drawnCard`, sorted by `compareCardIds`.
   - Opponent histories: if side is AI, use `humanDiscardedHistory` and `humanPickedFromDiscardHistory`. If side is human, extract from AI tellLog (or add `aiDiscardedHistory`/`aiPickedFromDiscardHistory` to GameState).

2. Create `src/ai/__tests__/build-view.test.ts`:
   - **Fixture 1:** Create a state with AI hand = 13 cards, phase = DRAW, side = 'ai'.
     - Assert: `view.hand.length === 13`, sorted by id.
     - Assert: `Object.keys(view)` matches exactly `['hand', 'discardPile', 'opponentDiscardedHistory', 'opponentPickedFromDiscardHistory', 'wildRank', 'turnCount', 'stockCount']`.
   - **Fixture 2:** Create a state with AI hand = 13 cards, drawnCard = KC, phase = DISCARD, side = 'ai'.
     - Assert: `view.hand.length === 14`, sorted by id, includes KC.
   - **Fixture 3:** Create a state with humanSlots (13 cards), drawnCard = KC, side = 'human'.
     - Assert: `view.hand.length === 14`, sorted by id, includes KC.
   - **Property test:** Generate 100 random states, assert `Object.keys(buildAiView(state, 'ai'))` always matches the expected key list.

**Files created:**
- `src/ai/build-view.ts`
- `src/ai/__tests__/build-view.test.ts`

**Commit message:**
```
feat(ai): task 2 - buildAiView

Satisfies: Requirement 1

Implements buildAiView to extract observable fields from GameState, enforcing the information barrier.
```

---

## Task 3: Discard Comparator

**Satisfies:** Requirement 6 (determinism)

**Goal:** Implement the total-order comparator for scored discard options.

### Subtasks

1. Create `src/ai/comparator.ts`:
   - Export `type ScoredOption = { option: DiscardOption, score: number, feedRisk: number, safe: number }`.
   - Export `compareScoredOptions(a: ScoredOption, b: ScoredOption): number`.
   - Sort order: `score` asc, then `option.points` desc, then `option.neighbourCount` asc, then `option.card.id` asc.

2. Create `src/ai/__tests__/comparator.test.ts`:
   - **Property test:** `compare(a, b) === -compare(b, a)` for all pairs.
   - **Property test:** `compare(a, a) === 0` for all candidates.
   - **Property test:** no two distinct candidates (different `option.card.id`) ever compare equal.
   - **Fixture test:** A has lower score than B → `compare(A, B) < 0`.
   - **Fixture test:** same score, A has higher points → `compare(A, B) < 0`.
   - **Fixture test:** same score and points, A has lower neighbourCount → `compare(A, B) < 0`.
   - **Fixture test:** same score, points, and neighbourCount, A has lower id → `compare(A, B) < 0`.

**Files created:**
- `src/ai/comparator.ts`
- `src/ai/__tests__/comparator.test.ts`

**Commit message:**
```
feat(ai): task 3 - discard comparator

Satisfies: Requirement 6

Implements total-order comparator for scored discard options with property tests (antisymmetry, identity, uniqueness).
```

---

## Task 4: Draw Decision

**Satisfies:** Requirement 2

**Goal:** Implement `decideDraw` with all four reason codes.

### Subtasks

1. Create `src/ai/decide-draw.ts`:
   - Export `decideDraw(view: AiView, profile: AiProfile): DrawDecision`.
   - Algorithm as specified in `design.md` section 3.
   - Use `classifyMeld(meld, wildRank).kind === 'PURE_SEQUENCE'` to check for pure sequences.
   - Handle edge case: empty discard pile → return `{ source: 'STOCK', reason: 'DRAW_DECK' }`.
   - **Lint rule:** Do not import `GameState` type. Only import `AiView`, engine types, and engine functions.

2. Create `src/ai/__tests__/decide-draw.test.ts`:
   - **Fixture 1:** Hand with no pure sequence, holds `5H 6H`, top discard `7H` (wildRank 8) → `{ source: 'DISCARD', reason: 'COMPLETES_PURE' }`. Use `makeCards` from engine tests.
   - **Fixture 2:** Hand A, top discard `KC` → `{ source: 'DISCARD', reason: 'WINS_NOW' }`.
   - **Fixture 3:** NORMAL profile, gain exactly 10 → `DISCARD` with `DEADWOOD_REDUCTION`; gain 9 → `STOCK` with `DRAW_DECK`.
   - **Fixture 4:** Top discard changes nothing → `{ source: 'STOCK', reason: 'DRAW_DECK' }`.
   - **Edge case:** Empty discard pile → `{ source: 'STOCK', reason: 'DRAW_DECK' }`.
   - **Property test:** Calling `decideDraw` twice with the same view and profile returns identical results.
   - **Lint check test:** Assert `decide-draw.ts` does not contain `import.*GameState` (use grep).
   - **Performance test (tagged `perf`):** Average over 100 calls < 50 ms per call.

**Files created:**
- `src/ai/decide-draw.ts`
- `src/ai/__tests__/decide-draw.test.ts`

**Commit message:**
```
feat(ai): task 4 - draw decision

Satisfies: Requirement 2

Implements decideDraw with WINS_NOW, COMPLETES_PURE, DEADWOOD_REDUCTION, and DRAW_DECK reasons. Includes fixtures 1-4, determinism property test, and lint enforcement.
```

---

## Task 5: Discard Decision

**Satisfies:** Requirement 3

**Goal:** Implement `decideDiscard` with declare check, candidate scoring, and reason codes.

### Subtasks

1. Create `src/ai/decide-discard.ts`:
   - Export `decideDiscard(view: AiView, profile: AiProfile, rng: Rng): DiscardDecision`.
   - Algorithm as specified in `design.md` section 4.
   - **RNG discipline:** Call `rng.next()` exactly once at the very start, on every path (including declare). Store the result.
   - Use `discardOptions` once, then filter for `deadwood === 0` entries for declare check.
   - Use `compareScoredOptions` for sorting.
   - **Lint rule:** Do not import `GameState` type.

2. Create `src/ai/__tests__/decide-discard.test.ts`:
   - **Fixture 5:** Hand A + `KC` drawn (14 cards) → `{ action: 'DECLARE', cardId: '4C', reason: 'DECLARE' }`. Match by suit+rank using `makeCards`.
   - **Fixture 6:** Isolated `KS` and isolated `3C` → `{ action: 'DISCARD', cardId: 'KS', reason: 'ISOLATED_HIGH_DUMP' }`.
   - **Fixture 7:** Isolated `10C` and `10H`, human picked `9C` → `{ action: 'DISCARD', cardId: '10H', reason: 'FEED_AVOIDED' }`.
   - **Fixture 8:** Isolated `6D` and `6S`, human discarded `5S` last turn → `{ action: 'DISCARD', cardId: '6S', reason: 'SAFE_DUMP' }`.
   - **Fixture 9 (EASY profile):** 1,000 seeded decisions with two distinct candidates → second-best picked in 15% ± 3% of runs.
   - **Property test:** Calling `decideDiscard` twice with the same view, profile, and rng state returns identical results.
   - **Property test:** Shuffling `view.hand` before passing it returns the same decision (same action, same cardId by suit+rank, same reason).
   - **RNG discipline test:** Call `decideDiscard` twice with two separate `Rng` instances created from the same seed. After both calls, call `.next()` on each rng and assert the returned values are identical (proving both advanced by exactly 1 step).
   - **Edge case:** No valid declarations (all 14 candidates invalid) → proceed to candidate scoring.
   - **Edge case:** `opponentDiscardedHistory` has fewer than 3 entries → `recentIds` is the entire history.
   - **Edge case:** `opponentPickedFromDiscardHistory` is empty → `feedRisk` is always 0.
   - **Lint check test:** Assert `decide-discard.ts` does not contain `import.*GameState` (use grep).
   - **Performance test (tagged `perf`):** Average over 100 calls < 150 ms per call.

**Files created:**
- `src/ai/decide-discard.ts`
- `src/ai/__tests__/decide-discard.test.ts`

**Commit message:**
```
feat(ai): task 5 - discard decision

Satisfies: Requirement 3

Implements decideDiscard with declare check, candidate scoring, and reason codes. Includes fixtures 5-9, determinism properties, RNG discipline test, and lint enforcement.
```

---

## Task 6: Play Turn and Tell Events

**Satisfies:** Requirements 5, 8

**Goal:** Implement `playAiTurn` and integrate with the reducer.

### Subtasks

1. Create `src/ai/play-turn.ts`:
   - Export `playAiTurn(state: GameState, side: Player, profile: AiProfile, rng: Rng): GameState`.
   - Algorithm as specified in `design.md` section 6.
   - Call `decideDraw`, apply `reduce(DRAW_DECK | DRAW_DISCARD)`, append PICK tell event if discard pile drawn.
   - Call `decideDiscard`, apply `reduce(DISCARD | DECLARE)`, append DISCARD or DECLARE tell event.
   - For human-seat declare, call `reduce({ type: 'AUTO_ARRANGE' })` first.
   - `TellEvent.turn` is set to `state.turnCount` **before** the action is applied.
   - If any `reduce()` call returns `{ ok: false }`, throw an error.

2. Create `src/ai/__tests__/play-turn.test.ts`:
   - **Integration test:** Start a fresh game, call `playAiTurn(state, 'human', NORMAL, rng)`.
     - Assert: `state.aiState.tellLog` has at least one entry (PICK or DISCARD).
     - Assert: the game state is valid (13 cards in AI hand after discard, correct phase, turnCount increased).
   - **Integration test:** Hand A + `KC` drawn → AI declares.
     - Assert: `tellLog` has a `DECLARE` entry.
     - Assert: `state.result !== null`, `state.result.winner === 'ai'`.
   - **Error case:** Call `playAiTurn` with a game-over state → throws error.
   - **Human-seat declare:** Create a state where the human seat can declare. Call `playAiTurn(state, 'human', NORMAL, rng)`.
     - Assert: `AUTO_ARRANGE` was applied (check `humanSlots` match `arrangeHand` output).
     - Assert: `DECLARE` succeeded.

**Files created:**
- `src/ai/play-turn.ts`
- `src/ai/__tests__/play-turn.test.ts`

**Commit message:**
```
feat(ai): task 6 - play turn and tell events

Satisfies: Requirements 5, 8

Implements playAiTurn, driving the engine via reduce() actions. Appends TellEvent entries to aiState.tellLog.
```

---

## Task 7: Information Leak Test

**Satisfies:** Requirement 1 (information barrier)

**Goal:** Validate that AI decisions do not depend on hidden information.

### Subtasks

1. Create `src/ai/__tests__/information-leak.test.ts`:
   - **Test 1 (opponent hand swap):** Generate 100 random game states (use fast-check to generate random hands, discard piles, histories).
     - For each state:
       - Build `view1 = buildAiView(state, 'ai')`.
       - Replace the opponent's hand with a different valid 13-card hand (keeping the same 106 unique cards).
       - Build `view2 = buildAiView(newState, 'ai')`.
       - Assert: `decideDraw(view1, NORMAL)` deep-equals `decideDraw(view2, NORMAL)`.
       - Assert: `decideDiscard(view1, NORMAL, rng1)` deep-equals `decideDiscard(view2, NORMAL, rng2)` (with identical rng states).
   - **Test 2 (stock reorder):** Generate 100 random game states.
     - For each state:
       - Build `view1 = buildAiView(state, 'ai')`.
       - Reorder the stock (keeping the same 106 unique cards).
       - Build `view2 = buildAiView(newState, 'ai')`.
       - Assert: `decideDraw(view1, NORMAL)` deep-equals `decideDraw(view2, NORMAL)`.
       - Assert: `decideDiscard(view1, NORMAL, rng1)` deep-equals `decideDiscard(view2, NORMAL, rng2)`.
   - **Test 3 (Object.keys):** Generate 100 random states, assert `Object.keys(buildAiView(state, 'ai'))` matches exactly `['hand', 'discardPile', 'opponentDiscardedHistory', 'opponentPickedFromDiscardHistory', 'wildRank', 'turnCount', 'stockCount']`.

**Files created:**
- `src/ai/__tests__/information-leak.test.ts`

**Commit message:**
```
test(ai): task 7 - information leak test

Satisfies: Requirement 1

Validates that AI decisions do not depend on opponent hand, opponent drawnCard, or stock order over 100 random states. Checks Object.keys and lint ban.
```

---

## Task 8: AI-vs-AI Simulation

**Satisfies:** Requirement 7

**Goal:** Implement the simulation harness and validate correctness, reproducibility, and stats.

### Subtasks

1. Create `src/ai/simulation.ts`:
   - Export `type SimStats = { gamesPlayed: number, avgTurnCount: number, winRateByProfileA: number, winRateByProfileB: number, drawRate: number, pickupRate: number }`.
   - Export `runAiVsAi(seedStart: number, count: number, profileA: AiProfile, profileB: AiProfile): SimStats`.
   - Algorithm as specified in `design.md` section 8.
   - For each game, call `playAiTurn` for both sides, alternating based on `state.currentPlayer`.
   - If `playAiTurn` throws an error, fail the test with the error message.
   - Validate: no illegal actions, no invalid declarations, every game ends.
   - Assert: `drawRate <= 0.20` (tripwire).

2. Create `src/ai/__tests__/simulation.test.ts`:
   - **Test 1 (100 games, default):** Run 100 NORMAL-vs-NORMAL games starting with seed 1.
     - Assert: `stats.gamesPlayed === 100`.
     - Assert: `stats.drawRate <= 0.20`.
     - Log stats: `avgTurnCount`, `winRateByProfileA`, `winRateByProfileB`, `drawRate`, `pickupRate`.
   - **Test 2 (reproducibility):** Run the same seed twice with NORMAL-vs-NORMAL.
     - Assert: same winner, same final scores, same turn count.
   - **Test 3 (golden games):** Record 10 NORMAL-vs-NORMAL games with seeds 1000-1009.
     - For each game, record: final turn count, winner, scores, hash of action list (checksum of tellLog events).
     - On first run, write to `src/ai/__tests__/fixtures/golden-games.json`. Commit after review.
     - In subsequent runs, load the fixture and assert the recorded values match.
   - **Test 4 (1,000 games, tagged `sim`):** Run 1,000 NORMAL-vs-NORMAL games starting with seed 10000.
     - Assert: `stats.gamesPlayed === 1000`.
     - Assert: `stats.drawRate <= 0.20`.
     - Performance: measure total time, set budget from first run (initial estimate: 60 seconds).
     - Tag with `test.concurrent.skip` or use vitest `test.skipIf(!process.env.RUN_SIM)` to exclude from default `pnpm test`.

3. Create `src/ai/__tests__/helpers/hash-actions.ts`:
   - Export `hashActions(tellLog: TellEvent[]): string` (simple checksum of event types and card ids).

**Files created:**
- `src/ai/simulation.ts`
- `src/ai/__tests__/simulation.test.ts`
- `src/ai/__tests__/helpers/hash-actions.ts`
- `src/ai/__tests__/fixtures/golden-games.json` (generated on first run)

**Commit message:**
```
test(ai): task 8 - AI-vs-AI simulation

Satisfies: Requirement 7

Implements simulation harness with 100-game tests (default), 1,000-game tests (tagged sim), reproducibility checks, golden games, and performance validation.
```

---

## Task 9: Performance Test

**Satisfies:** Requirement 4

**Goal:** Validate that all three profiles complete decisions in under 150 ms.

### Subtasks

1. Create `src/ai/__tests__/performance.test.ts`:
   - **Test (tagged `perf`):** Generate 100 random 14-card hands.
     - For each hand, measure time for `decideDraw` (100 calls) and `decideDiscard` (100 calls) with EASY, NORMAL, and HARD profiles.
     - Average per call: `decideDraw` < 50 ms, `decideDiscard` < 150 ms.
     - Log results for each profile.

**Files created:**
- `src/ai/__tests__/performance.test.ts`

**Commit message:**
```
test(ai): task 9 - performance test

Satisfies: Requirement 4

Validates that all three profiles complete decisions in under 150 ms per move.
```

---

## Task 10: Index and README

**Satisfies:** Documentation

**Goal:** Export the public API and document usage.

### Subtasks

1. Create `src/ai/index.ts`:
   - Re-export all public functions and types: `decideDraw`, `decideDiscard`, `playAiTurn`, `buildAiView`, `runAiVsAi`, `AI_PROFILES`.
   - Re-export types: `AiView`, `DrawDecision`, `DiscardDecision`, `AiProfile`, `DrawReason`, `DiscardReason`, `SimStats`.

2. Create `src/ai/README.md`:
   - Brief overview: "Pure, deterministic AI opponent with three difficulty profiles."
   - API summary: `decideDraw`, `decideDiscard`, `playAiTurn`, `buildAiView`, `runAiVsAi`.
   - Example: calling `playAiTurn` from the UI.
   - Example: running an AI-vs-AI simulation.
   - Performance notes: `decideDraw` < 50 ms, `decideDiscard` < 150 ms, 1,000 games time budget.
   - Testing notes: 9 fixtures, property tests, information-leak test, golden games, 100 games in `pnpm test`, 1,000 in `pnpm test:sim`.

**Files created:**
- `src/ai/index.ts`
- `src/ai/README.md`

**Commit message:**
```
docs(ai): task 10 - index and README

Exports public API and documents usage, examples, and performance.
```

---

## Summary

10 tasks, 56 acceptance criteria, test-first approach. Every fixture from `ai-opponent.md` is covered (fixtures 1-9), every determinism rule from `determinism.md` is enforced (properties, golden games, comparator tests, RNG discipline), and all performance targets are validated (150 ms per move, 1,000-game time budget).

**Task dependency:**
- Task 1 (types) must complete before all others.
- Task 2 (buildAiView) must complete before Tasks 4, 5, 6.
- Task 3 (comparator) must complete before Task 5 (decideDiscard).
- Tasks 4 and 5 must complete before Task 6 (playAiTurn).
- Tasks 4, 5, 6 must complete before Tasks 7, 8, 9 (information leak, simulation, performance).
- Task 10 (docs) is last.

**Branch strategy:**
- Complete M1-engine-patch first on branch `m1-engine-patch` (branched from `main` after M1 is merged).
- Merge `m1-engine-patch` into `main`.
- Create new branch `m1-5-ai-opponent` from `main`.
- Complete all 10 tasks on `m1-5-ai-opponent`.
- After all tests pass, merge `m1-5-ai-opponent` into `main`.

**Test separation:**
- `pnpm test`: runs all tests except those tagged `sim` or `perf` (100-game simulation, performance tests).
- `pnpm test:sim`: runs only tests tagged `sim` (1,000-game simulation).
- `pnpm test:perf`: runs only tests tagged `perf` (performance benchmarks).

**Estimated effort:**
- Task 1: 1 hour (types and profiles, straightforward)
- Task 2: 2 hours (buildAiView + fixtures + Object.keys test)
- Task 3: 2 hours (comparator + property tests)
- Task 4: 3 hours (draw decision + fixtures + lint check + performance)
- Task 5: 5 hours (discard decision + 9 fixtures + properties + RNG discipline + lint check + performance)
- Task 6: 3 hours (play turn + tell events + integration tests)
- Task 7: 2 hours (information leak test)
- Task 8: 4 hours (simulation harness + golden games + stats + 1,000-game test)
- Task 9: 1 hour (performance test)
- Task 10: 1 hour (docs)
- **Total: 24 hours** (approximately 4 days at 6 hours/day)
