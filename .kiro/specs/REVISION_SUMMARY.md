# Spec Revision Summary

Revised all four specs (M1-engine-patch and M1.5-ai-opponent) based on real engine names and requested changes.

---

## Real Engine Names Confirmed

✅ **RNG:** `Rng` type, `createRng(seed)` constructor  
✅ **Actions:** `DRAW_DECK`, `DRAW_DISCARD`, `DISCARD`, `DECLARE` (all with optional `reason?: string`)  
✅ **Initial state:** `createInitialState(seed, options?)`  
✅ **Comparator:** `compareCardIds(a, b)` from `utils.ts`  
✅ **Points/wild:** Inline checks for `card.isPrintedJoker` and `card.rank === wildRank` (no dedicated helpers)  
✅ **GameState fields:** `aiHand`, `humanSlots`, `discardPile`, `stock`, `drawnCard`, `phase`, `currentPlayer`, `turnCount`, `wildRank`, `seed`, `reshuffleCount`, `humanDiscardedHistory`, `humanPickedFromDiscardHistory`, `aiState: { tellLog }`, `result`  
✅ **TellEvent:** Already defined in engine types with `turn`, `type`, `cardId`, `reason: string`, `reasonVisible`  
✅ **Classify:** `classifyMeld(cards, wildRank)` returns `{ kind: MeldKind, naturalCount, jokerCount }`

---

## Changes Applied

### 1. ✅ Removed AI_TURN action, AI drives engine via reduce()

**Before:** Reducer accepted `AI_TURN` action with `{ profile, seed }`.  
**After:** `playAiTurn(state, side, profile, rng)` in `src/ai/play-turn.ts` calls `reduce(DRAW_DECK | DRAW_DISCARD | DISCARD | DECLARE)` with reason codes.

**Impact:**
- Requirement 8 rewritten: AI logic lives entirely in `src/ai`, no engine → AI import.
- Task 6 rewritten: `playAiTurn` drives the engine through `reduce()` actions.
- Design section 6 updated with full algorithm.

### 2. ✅ Flat GameState (aiHand, aiTellLog), TellEvent in engine

**Before:** Specs used nested structures, TellEvent defined in AI.  
**After:** Use flat `state.aiHand`, `state.aiState.tellLog`. `TellEvent` defined once in `src/engine/types.ts` with `reason: string`. `DrawReason` and `DiscardReason` live in `src/ai/types.ts` as string union types.

**Impact:**
- Requirements 1.2, 5.1 updated with correct field paths.
- Design section 2 (buildAiView) uses `state.aiHand`, `state.humanSlots.flat()`.
- Design section 5 (TellEvent) clarifies type locations.

### 3. ✅ buildAiView in src/ai/build-view.ts

**Before:** `buildAiView` was in the engine patch spec.  
**After:** `buildAiView(state, side)` lives in `src/ai/build-view.ts` (Task 2).

**Impact:**
- M1-engine-patch requirements no longer include `buildAiView`.
- M1-engine-patch now has 3 requirements (discardOptions, neighbourhood helpers, AUTO_ARRANGE).
- M1.5-ai Task 2 added: implement `buildAiView` with fixtures and Object.keys test.
- Hand = `aiHand + drawnCard` (AI DISCARD phase) or `humanSlots.flat() + drawnCard` (human seat), sorted by `compareCardIds`.
- No opponent drawnCard exposed.

### 4. ✅ decideDiscard calls discardOptions() once, declare check only for deadwood=0

**Before:** decideDiscard checked all 14 cards for declare, then recomputed deadwood for scoring.  
**After:** Call `discardOptions(hand14)` once. Declare check only for entries with `deadwood === 0`. Scoring and baseline reason reuse the same `discardOptions` data.

**Impact:**
- Requirement 3.4 updated: "Call `discardOptions(view.hand, view.wildRank)` once. For entries where `deadwood === 0`, test whether `arrangeHand(option.rest, wildRank)` passes `evaluateDeclaration`."
- Design section 4 step 1 updated with new algorithm.
- Performance improved (no redundant `bestPartition` calls).

### 5. ✅ decideDiscard calls rng.next() once at the very start on EVERY path

**Before:** RNG called only when mistakeRate > 0, only on discard path (not declare).  
**After:** `rng.next()` called exactly once at the very start of `decideDiscard`, on every path (including declare). Stored value used only if `mistakeRate > 0` after scoring.

**Impact:**
- Requirement 3.3 added: "The function calls `rng.next()` exactly once at the very start, on every path (including declare). Store the result. Use it only if `profile.mistakeRate > 0` after scoring is complete."
- Requirement 3.13 updated: RNG discipline test uses two separate `Rng` instances from the same seed, calls `.next()` after both `decideDiscard` calls, asserts identical values (proving both advanced by 1 step).
- Design section 4 step 0 added: "Call `rng.next()` exactly once at the very start, on every path."
- Task 5 subtask 1 updated with RNG discipline.

### 6. ✅ playAiTurn(state, side, profile, rng), AUTO_ARRANGE for human-seat declares

**Before:** `playAiTurn` only handled AI seat.  
**After:** `playAiTurn(state, side, profile, rng)` works for both seats. For human-seat declares, calls `reduce({ type: 'AUTO_ARRANGE' })` before `DECLARE`.

**Impact:**
- Requirement 5.2 updated: `playAiTurn` signature includes `side: Player`.
- Requirement 5.9 added: "The AI simulation harness uses `playAiTurn` for both sides. For the human seat, it calls `reduce({ type: 'AUTO_ARRANGE' })` before `DECLARE`."
- M1-engine-patch Requirement 3 added: `AUTO_ARRANGE` action applies best 3+3+3+4 partition to `humanSlots`.
- Design section 6 step 9 added: "If `side === 'human'` and `discardDecision.action === 'DECLARE'`, call `reduce({ type: 'AUTO_ARRANGE' })` first."
- Task 6 integration test added for human-seat declare with AUTO_ARRANGE.

### 7. ✅ Simulation: 100 games in pnpm test, 1,000 in pnpm test:sim

**Before:** 1,000 games in default test suite.  
**After:** `runAiVsAi` in `src/ai/simulation.ts`. 100 games in `pnpm test` (default), 1,000 in `pnpm test:sim` (tagged `sim`). Time budget set from measured baseline.

**Impact:**
- Requirement 7.6 added: "Test separation: `pnpm test` runs 100 games total (e.g., 10 games × 10 seeds). `pnpm test:sim` runs 1,000 games per pairing. The 1,000-game test is tagged `sim` and excluded from default `pnpm test`."
- Requirement 7.7 updated: "Performance: The 1,000-game harness time budget is set from a measured baseline run on the development machine. Initial estimate: 60 seconds; adjust after first real run."
- Task 8 subtask 2 test 1: 100 games (default), test 4: 1,000 games (tagged `sim`).
- Task summary updated: "100 games in `pnpm test`, 1,000 in `pnpm test:sim`."

### 8. ✅ Fixtures use makeCards and match by suit+rank

**Before:** Fixtures matched by exact card id.  
**After:** Fixtures use `makeCards` helper (from engine tests) to avoid stale wild flags, match results by suit+rank instead of exact card id.

**Impact:**
- Requirements 2.5-2.8, 3.8-3.11 updated: "Match by suit+rank using `makeCards`."
- Task 4 subtask 2, Task 5 subtask 2: "Use `makeCards` from engine tests."
- Design section 10.1 updated: "Assert the exact `source`/`action`, `cardId` (match by suit+rank using `makeCards`), and `reason` returned."

### 9. ✅ hadPure/completesPure use classifyMeld(meld, wildRank).kind

**Before:** Unclear how to check for pure sequences.  
**After:** `bestPartition(hand13, wildRank).melds.some(meld => classifyMeld(meld, wildRank).kind === 'PURE_SEQUENCE')`.

**Impact:**
- Requirement 2.3 updated: "hadPure: whether `bestPartition(hand13, wildRank).melds` contains a meld where `classifyMeld(meld, wildRank).kind === 'PURE_SEQUENCE'`."
- Design section 3 step 2, step 6 updated with `classifyMeld` usage.
- Task 4 subtask 1 updated: "Use `classifyMeld(meld, wildRank).kind === 'PURE_SEQUENCE'` to check for pure sequences."

### 10. ✅ Added DiscardReason 'DECLARE' and 'MISTAKE', TellEvent.turn = turnCount before action

**Before:** DiscardReason only had 4 values, TellEvent.turn semantics unclear.  
**After:** `DiscardReason` includes `'DECLARE'` (returned when declaring) and `'MISTAKE'` (returned when EASY profile picks second-best). `TellEvent.turn` is the turnCount **before** the action is applied.

**Impact:**
- Requirement 3.2 updated: `DiscardReason` is one of `'MIN_DEADWOOD'`, `'ISOLATED_HIGH_DUMP'`, `'FEED_AVOIDED'`, `'SAFE_DUMP'`, `'DECLARE'`, `'MISTAKE'`.
- Requirement 5.3 added: "`TellEvent.turn` is set to `state.turnCount` **before** the action is applied."
- Design section 4 step 9 updated: "If reason is already `'MISTAKE'`, return `{ action: 'DISCARD', cardId: final.option.card.id, reason: 'MISTAKE' }`."
- Design section 5 updated: "`TellEvent.turn` is set to `state.turnCount` **before** the action is applied."
- Task 1 subtask 1 updated: `DiscardReason` includes `'DECLARE'` and `'MISTAKE'`.

### 11. ✅ Information-leak test: exact Object.keys(view), lint ban on GameState, state-level swap

**Before:** Information-leak test only swapped opponent hand.  
**After:** Three tests: (1) swap opponent hand keeping 106 distinct cards, (2) reorder stock keeping 106 distinct cards, (3) assert `Object.keys(view)` matches exact list. Lint rule bans `import.*GameState` in `decide-*.ts` files.

**Impact:**
- Requirement 1.4 updated: "For 100 random game states, replacing the opponent's hand with a different valid 13-card hand, or reordering the stock (keeping the same 106 unique cards), must not change `decideDraw` or `decideDiscard` output."
- Requirement 1.5 added: "`Object.keys(view)` must match exactly `['hand', 'discardPile', 'opponentDiscardedHistory', 'opponentPickedFromDiscardHistory', 'wildRank', 'turnCount', 'stockCount']` in that order."
- Requirement 1.6 added: "`src/ai/decide-draw.ts` and `src/ai/decide-discard.ts` must not import `GameState` type. (eslint-disable comments are forbidden.)"
- Task 7 subtask 1 updated: Three tests (opponent hand swap, stock reorder, Object.keys check).
- Task 4 subtask 2, Task 5 subtask 2: Lint check test added (use grep).

### 12. ✅ Branch from main after m1-done; engine patch first, then AI

**Before:** Branch from `m1-rule-engine`.  
**After:** Branch `m1-engine-patch` from `main` (after M1 is merged). Merge patch into `main`. Branch `m1-5-ai-opponent` from `main`.

**Impact:**
- M1-engine-patch tasks.md: "Branch: `m1-engine-patch` (new branch from `main` after M1 is merged)."
- M1.5-ai tasks.md: "Branch: `m1-5-ai-opponent` (new branch from `main` after M1-engine-patch is merged)."
- Task 8 (AI simulation) branch strategy updated.

### 13. ✅ Golden-game values recorded on first run, committed after review

**Before:** Golden-game fixtures were pre-defined.  
**After:** On first run, `simulation.test.ts` records the values to `golden-games.json`. Developer reviews and commits. Subsequent runs assert against the fixture.

**Impact:**
- Requirement 6.8 updated: "The fixture values are recorded on first run, committed after review, and checked in subsequent runs. Any AI change that alters them requires an intentional fixture update."
- Design section 8 updated: "On first run, write these values to a JSON file (e.g., `src/ai/__tests__/fixtures/golden-games.json`). Commit after review. In subsequent runs, assert the recorded values match."
- Task 8 subtask 2 test 3 updated: "On first run, write to `golden-games.json`. Commit after review. In subsequent runs, load the fixture and assert the recorded values match."
- Task 8 files created includes `golden-games.json (generated on first run)`.

---

## Spec Name Differences Found and Fixed

| Spec Name | Real Engine Name | Fixed In |
|-----------|------------------|----------|
| `RNG` | `Rng` | All specs |
| `createSeededRng` | `createRng` | All specs |
| `DRAW_STOCK` / `DRAW_DISCARD` actions | `DRAW_DECK` / `DRAW_DISCARD` | All specs |
| `compareCards` | `compareCardIds` | All specs |
| `getPoints(card, wildRank)` | Inline: `card.isPrintedJoker \|\| card.rank === wildRank ? 0 : (A/K/Q/J/10=10, 2-9=rank)` | All specs |
| `isWild(card, wildRank)` | Inline: `card.rank === wildRank` | All specs |
| `bestPartition().melds` returns | Card arrays, not MeldClassification | Use `classifyMeld(meld, wildRank).kind` |
| `AI_TURN` action | Does not exist | Removed |
| `aiState.tellLog` | `state.aiState.tellLog` | All specs |
| `buildAiView` location | `src/ai/build-view.ts` | Moved from engine patch to AI spec |

---

## Summary by Spec

### M1-Engine-Patch

**Changes:**
1. Removed `buildAiView` (moved to AI spec).
2. Added `AUTO_ARRANGE` action (Requirement 3, Task 4).
3. Used real engine names: `Rng`, `createRng`, `compareCardIds`.
4. Total: 3 requirements, 15 acceptance criteria, 5 tasks.

**Files:**
- `.kiro/specs/m1-engine-patch/requirements.md` ✅
- `.kiro/specs/m1-engine-patch/design.md` ✅
- `.kiro/specs/m1-engine-patch/tasks.md` ✅

### M1.5-AI-Opponent

**Changes:**
1. Removed `AI_TURN` action, `playAiTurn` drives engine via `reduce()`.
2. Used flat `GameState` (`aiHand`, `aiState.tellLog`), `TellEvent` in engine.
3. Added `buildAiView` as Task 2.
4. `decideDiscard` calls `discardOptions()` once, declare check only for `deadwood=0`.
5. `rng.next()` called once at start on every path.
6. `playAiTurn(state, side, profile, rng)` works for both seats, `AUTO_ARRANGE` for human declares.
7. 100 games in `pnpm test`, 1,000 in `pnpm test:sim`.
8. Fixtures use `makeCards`, match by suit+rank.
9. `hadPure`/`completesPure` use `classifyMeld(meld, wildRank).kind`.
10. Added `DiscardReason` values `'DECLARE'` and `'MISTAKE'`, `TellEvent.turn` = turnCount before action.
11. Information-leak test: Object.keys, lint ban, state-level swap keeping 106 unique cards.
12. Branch from `main` after M1 is merged.
13. Golden-game values recorded on first run, committed after review.

**Total:** 8 requirements, 56 acceptance criteria, 10 tasks.

**Files:**
- `.kiro/specs/m1-5-ai-opponent/requirements.md` ✅
- `.kiro/specs/m1-5-ai-opponent/design.md` ✅
- `.kiro/specs/m1-5-ai-opponent/tasks.md` ✅

---

## Verification Checklist

✅ All real engine names used consistently  
✅ No `AI_TURN` action (AI drives engine via `reduce()`)  
✅ Flat `GameState` fields (`aiHand`, `aiState.tellLog`)  
✅ `TellEvent` in engine, `DrawReason`/`DiscardReason` in AI  
✅ `buildAiView` in `src/ai/build-view.ts` (Task 2)  
✅ `decideDiscard` calls `discardOptions()` once  
✅ `rng.next()` once at start on every path  
✅ `playAiTurn(state, side, profile, rng)` with `AUTO_ARRANGE`  
✅ 100 games in `pnpm test`, 1,000 in `pnpm test:sim`  
✅ Fixtures use `makeCards`, match by suit+rank  
✅ `classifyMeld(meld, wildRank).kind` for pure sequence checks  
✅ `DiscardReason` includes `'DECLARE'` and `'MISTAKE'`  
✅ `TellEvent.turn` = turnCount before action  
✅ Information-leak: Object.keys, lint ban, state-level swap  
✅ Branch from `main` after M1 merged  
✅ Golden games recorded on first run, committed after review  

**All specs revised and ready for implementation.**
