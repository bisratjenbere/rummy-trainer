# M1-Engine-Patch: Tasks

**Branch:** `m1-engine-patch` (new branch from `main` after M1 is merged)

**Quality gates:** Every task must pass `pnpm typecheck`, `pnpm lint`, and `pnpm test` before commit.

**Commit rule:** One commit per task, with both implementation and tests, following `git-workflow.md`.

---

## Task 1: getPoints and isWild Helpers

**Satisfies:** Requirement 4

**Goal:** Implement pure helper functions to derive card points and wild status from wildRank.

### Subtasks

1. Create `src/engine/card-helpers.ts`:
   - Export `getPoints(card: Card, wildRank: number): number`.
   - Algorithm as specified in `design.md` section 1.
   - Export `isWild(card: Card, wildRank: number): boolean`.
   - Algorithm as specified in `design.md` section 1.

2. Create `src/engine/__tests__/card-helpers.test.ts`:
   - **Fixture 1:** printed joker with wildRank 8 → `getPoints = 0`, `isWild = false`.
   - **Fixture 2:** `8H` with wildRank 8 → `getPoints = 0`, `isWild = true`.
   - **Fixture 3:** `KS` with wildRank 8 → `getPoints = 10`, `isWild = false`.
   - **Fixture 4:** `5D` with wildRank 8 → `getPoints = 5`, `isWild = false`.
   - **Fixture 5:** `AH` with wildRank 8 → `getPoints = 10`, `isWild = false`.
   - **Property test:** Calling `getPoints` and `isWild` with the same card and wildRank always returns the same result.

**Files created:**
- `src/engine/card-helpers.ts`
- `src/engine/__tests__/card-helpers.test.ts`

**Commit message:**
```
feat(engine): task 1 - getPoints and isWild helpers

Satisfies: Requirement 4

Implements pure helpers to derive card points and wild status from wildRank.
```

---

## Task 2: Types and Test Helpers

**Satisfies:** Requirements 1, 2 (types only)

**Goal:** Define `DiscardOption` type, `AUTO_ARRANGE` action, and prepare test helpers.

### Subtasks

1. Update `src/engine/types.ts`:
   - Export `DiscardOption` interface with fields: `card`, `rest`, `partition`, `deadwood`, `points`, `neighbourCount` (all readonly).

2. Update `src/engine/types.ts`:
   - Add `'AUTO_ARRANGE'` to the `Action` union: `| { type: 'AUTO_ARRANGE' }`.

3. Create `src/engine/__tests__/helpers/make-cards.ts`:
   - Export `makeCards(shorthand: string[], wildRank: number): Card[]`.
   - Parse shorthand (e.g., `['5H', '6H', '7H']`), create cards with correct ids, apply `applyWildRank`.
   - Used by all discard-options tests to avoid stale wild flags.

4. Create `src/engine/__tests__/discard-options.test.ts`:
   - Placeholder file with one passing test: `describe('discard-options')`.

**Files created/modified:**
- `src/engine/types.ts` (add `DiscardOption`, `AUTO_ARRANGE`)
- `src/engine/__tests__/helpers/make-cards.ts` (new)
- `src/engine/__tests__/discard-options.test.ts` (new)

**Commit message:**
```
feat(engine): task 2 - discard-options types

Satisfies: Requirements 1, 2

Defines DiscardOption type, AUTO_ARRANGE action, and makeCards test helper.
```

---

## Task 3: neighbourCount and isolated

**Satisfies:** Requirement 2

**Goal:** Implement card neighborhood helpers with fixtures and property tests.

### Subtasks

1. Create `src/engine/discard-options.ts`:
   - Export `neighbourCount(card: Card, hand: Card[], wildRank: number): number`.
   - Algorithm as specified in `design.md` section 3.
   - Export `isolated(card: Card, hand: Card[], wildRank: number): boolean`.
   - Algorithm as specified in `design.md` section 3.

2. Update `src/engine/__tests__/discard-options.test.ts`:
   - **Fixture 1:** `KS` alone in a hand of unrelated cards → `neighbourCount = 0`, `isolated = true`.
   - **Fixture 2:** `6H 7H 8H` (wildRank 8, so 8H is wild) → `6H` has `neighbourCount = 1` (only 7H is near), `7H` has `neighbourCount = 1` (only 6H is near), `8H` has `neighbourCount = 0` and `isolated = false` (wild).
   - **Fixture 3:** printed joker alone → `neighbourCount = 0`, `isolated = false`.
   - **Fixture 4:** `9H 9S` → each has `neighbourCount = 1` (same rank, different suit).
   - **Property test:** Generate 100 random hands with fast-check, shuffle each hand, assert `neighbourCount` and `isolated` return the same result for each card.

**Files created/modified:**
- `src/engine/discard-options.ts` (new)
- `src/engine/__tests__/discard-options.test.ts` (add tests)

**Commit message:**
```
feat(engine): task 3 - neighbourCount and isolated

Satisfies: Requirement 2

Implements card neighborhood helpers with fixtures and property tests.
```

---

## Task 4: discardOptions

**Satisfies:** Requirement 1

**Goal:** Implement `discardOptions` with sorting, fixtures, and performance test.

### Subtasks

1. Update `src/engine/discard-options.ts`:
   - Import `getPoints` from `./card-helpers`.
   - Export `discardOptions(cards14: Card[], wildRank: number): DiscardOption[]`.
   - Algorithm as specified in `design.md` section 2.
   - Use `getPoints(c, wildRank)` for the `points` field.
   - Throw `Error('discardOptions requires exactly 14 cards')` if `cards14.length !== 14`.
   - Implement `compareOptions` comparator as specified.

2. Update `src/engine/__tests__/discard-options.test.ts`:
   - **Fixture 1:** 14-card hand (use `makeCards`), wildRank 8.
     - Assert: result length is 14.
     - Assert: first entry's card matches `bestDiscard(cards14, wildRank).card` (by suit+rank).
     - Assert: entries are sorted (verify deadwood order, then points order for ties).
   - **Fixture 2:** Hand with two cards tied in deadwood, different points → higher points comes first.
   - **Fixture 3:** Hand with two cards tied in deadwood and points, different neighbourCount → lower neighbourCount comes first.
   - **Property test:** Generate a 14-card hand with fast-check, shuffle it, call `discardOptions` twice, assert first entry has the same card id.
   - **Error case:** Call with 13 cards → throws error.
   - **Error case:** Call with 15 cards → throws error.
   - **Performance test (tagged `perf`):** Generate 10 random 14-card hands, measure average time, assert < 100 ms per call.

**Files created/modified:**
- `src/engine/discard-options.ts` (add `discardOptions`)
- `src/engine/__tests__/discard-options.test.ts` (add tests)

**Commit message:**
```
feat(engine): task 4 - discardOptions

Satisfies: Requirement 1

Implements discardOptions with total-order sorting, fixtures, property tests, and performance validation (< 100 ms). Uses getPoints helper.
```

---

## Task 5: AUTO_ARRANGE Action

**Satisfies:** Requirement 3

**Goal:** Implement the `AUTO_ARRANGE` reducer case with fixtures.

### Subtasks

1. Update `src/engine/reducer.ts`:
   - Add case `'AUTO_ARRANGE'` in the `reduce` switch.
   - Algorithm as specified in `design.md` section 4.
   - If `state.result !== null`, return `{ ok: false, error: 'GAME_OVER' }`.
   - Otherwise, flatten `humanSlots`, call `arrangeHand`, return new slots.

2. Create `src/engine/__tests__/auto-arrange.test.ts`:
   - **Fixture 1:** Create a state with 13 cards in `humanSlots` (sub-optimal arrangement), `drawnCard = null`.
     - Dispatch `{ type: 'AUTO_ARRANGE' }`.
     - Assert: `result.ok === true`.
     - Assert: `result.state.humanSlots` matches `arrangeHand(flat, wildRank).slots`.
     - Assert: `drawnCard`, `phase`, `turnCount`, `currentPlayer` unchanged.
   - **Fixture 2:** Create a state with 13 cards in `humanSlots`, `drawnCard = KC`.
     - Dispatch `{ type: 'AUTO_ARRANGE' }`.
     - Assert: `result.ok === true`.
     - Assert: `result.state.humanSlots` matches `arrangeHand(flat, wildRank).slots`.
     - Assert: `drawnCard = KC` (unchanged).
   - **Error case:** `state.result !== null` (game over) → `{ ok: false, error: 'GAME_OVER' }`.

**Files created/modified:**
- `src/engine/reducer.ts` (add `AUTO_ARRANGE` case)
- `src/engine/__tests__/auto-arrange.test.ts` (new)

**Commit message:**
```
feat(engine): task 5 - AUTO_ARRANGE action

Satisfies: Requirement 3

Implements AUTO_ARRANGE reducer case to apply best partition to humanSlots.
```

---

## Task 6: Index and README

**Satisfies:** Documentation

**Goal:** Export the new functions and document their usage.

### Subtasks

1. Update `src/engine/index.ts`:
   - Re-export `getPoints`, `isWild` from `./card-helpers`.
   - Re-export `discardOptions`, `neighbourCount`, `isolated` from `./discard-options`.
   - Re-export `DiscardOption` type from `./types`.

2. Update `src/engine/README.md`:
   - Add section "M1-Engine-Patch Functions".
   - Document `getPoints`, `isWild`, `discardOptions`, `neighbourCount`, `isolated` with one-line descriptions and example usage.
   - Document `AUTO_ARRANGE` action with example.
   - Performance note: `discardOptions` completes in < 100 ms.

**Files created/modified:**
- `src/engine/index.ts` (add exports)
- `src/engine/README.md` (add documentation)

**Commit message:**
```
docs(engine): task 6 - export and document patch functions

Exports getPoints, isWild, discardOptions, neighbourCount, isolated, and AUTO_ARRANGE with usage examples.
```

---

## Summary

6 tasks, 20 acceptance criteria, test-first approach. `getPoints` and `isWild` derive card points and wild status from wildRank. `discardOptions` returns 14 sorted candidates in < 100 ms. `neighbourCount` and `isolated` are deterministic helpers tested with properties. `AUTO_ARRANGE` applies the best partition to `humanSlots`. All extend `src/engine` without modifying M1 logic.

**Task dependency:**
- Task 1 (getPoints/isWild) must complete first.
- Task 2 (types) must complete before Tasks 3, 4, 5.
- Task 3 (neighbourCount) must complete before Task 4 (discardOptions, which uses neighbourCount).
- Task 4 (discardOptions) depends on Tasks 1 and 3.
- Task 5 (AUTO_ARRANGE) is independent, can run after Task 2.
- Task 6 (docs) is last.

**Branch strategy:**
- Create branch `m1-engine-patch` from `main` after M1 is merged.
- Complete all 6 tasks on `m1-engine-patch`.
- After all tests pass, merge `m1-engine-patch` into `main`.
- Create branch `m1-5-ai-opponent` from `main` after the patch is merged.

**Estimated effort:**
- Task 1: 1 hour (getPoints + isWild + fixtures)
- Task 2: 1 hour (types + makeCards helper)
- Task 3: 2 hours (neighbourCount + isolated + fixtures + properties)
- Task 4: 3 hours (discardOptions + comparator + fixtures + performance)
- Task 5: 2 hours (AUTO_ARRANGE + fixtures)
- Task 6: 1 hour (docs)
- **Total: 10 hours** (approximately 1.7 days at 6 hours/day)
