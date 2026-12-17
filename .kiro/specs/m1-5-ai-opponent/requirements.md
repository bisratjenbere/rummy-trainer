# M1.5 AI Opponent: Requirements

## Overview

Implement a fair, deterministic AI opponent that makes draw and discard decisions using only visible information, provides observable "tells" for card-reading practice, and supports three difficulty profiles (EASY, NORMAL, HARD).

The AI must be pure, side-agnostic (can play either seat), and fast enough for real-time play. All logic must derive from the engine's existing rules; the AI adds no new game rules. The AI drives the engine through `reduce(DRAW_DECK | DRAW_DISCARD | DISCARD | DECLARE)` actions with reason codes.

---

## Requirement 1: AiView and Information Barrier

**While** the AI is making a decision,  
**the system shall** provide only the information a human player could observe,  
**so that** the AI never gains an unfair advantage.

### Acceptance Criteria

1.1. `AiView` type exports exactly these fields: `hand: Card[]`, `discardPile: Card[]`, `opponentDiscardedHistory: string[]`, `opponentPickedFromDiscardHistory: string[]`, `wildRank: number`, `turnCount: number`, `stockCount: number` (all readonly).

1.2. `buildAiView(state: GameState, side: Player): AiView` (in `src/ai/build-view.ts`) returns an `AiView` with:
   - `hand`: If `side === 'ai'` and `phase === 'DISCARD'`, `state.aiHand.concat(state.drawnCard!).sort(compareCardIds)`. If `phase === 'DRAW'`, `state.aiHand.sort(compareCardIds)`. If `side === 'human'`, `state.humanSlots.flat().concat(state.drawnCard ? [state.drawnCard] : []).sort(compareCardIds)`.
   - `discardPile` = `state.discardPile` (full pile, oldest first)
   - `opponentDiscardedHistory` = opponent's discarded history (card ids)
   - `opponentPickedFromDiscardHistory` = opponent's picked history (card ids)
   - `wildRank` = `state.wildRank`
   - `turnCount` = `state.turnCount`
   - `stockCount` = `state.stock.length`

1.3. `AiView` has no field for the opponent's hand, opponent's drawnCard, or stock order.

1.4. **Information-leak test:** For 100 random game states, replacing the opponent's hand with a different valid 13-card hand, or reordering the stock (keeping the same 106 unique cards), must not change `decideDraw` or `decideDiscard` output.

1.5. **Object.keys test:** `Object.keys(view)` must match exactly `['hand', 'discardPile', 'opponentDiscardedHistory', 'opponentPickedFromDiscardHistory', 'wildRank', 'turnCount', 'stockCount']` in that order.

1.6. **Lint rule:** `src/ai/decide-draw.ts` and `src/ai/decide-discard.ts` must not import `GameState` type. (eslint-disable comments are forbidden.)

---

## Requirement 2: Draw Decision

**While** the AI is in the DRAW phase,  
**the system shall** pick the discard pile only when it wins immediately, completes a pure sequence, or reduces deadwood by at least `profile.pickThreshold`,  
**so that** the AI does not leak information unnecessarily.

### Acceptance Criteria

2.1. `decideDraw(view: AiView, profile: AiProfile): DrawDecision` returns `{ source: 'STOCK' | 'DISCARD', reason: DrawReason }`.

2.2. `DrawReason` is one of: `'WINS_NOW'`, `'COMPLETES_PURE'`, `'DEADWOOD_REDUCTION'`, `'DRAW_DECK'`.

2.3. The function computes:
   - `current = deadwood(hand13, wildRank)`
   - `hadPure`: whether `bestPartition(hand13, wildRank).melds` contains a meld where `classifyMeld(meld, wildRank).kind === 'PURE_SEQUENCE'`
   - `sim = bestDiscard(hand13 + topDiscard, wildRank)`
   - `gain = current - sim.deadwood`
   - `winsNow`: whether `sim.deadwood === 0` and `arrangeHand(sim.rest, wildRank)` passes `evaluateDeclaration`
   - `completesPure`: whether `!hadPure && sim.partition.melds` contains a meld where `classifyMeld(meld, wildRank).kind === 'PURE_SEQUENCE'`

2.4. The AI picks the discard pile **if and only if** `winsNow || completesPure || gain >= profile.pickThreshold`, returning the first matching reason in that order. Otherwise it returns `{ source: 'STOCK', reason: 'DRAW_DECK' }`.

2.5. **Fixture 1:** Hand with no pure sequence, holds `5H 6H`, top discard `7H` (wildRank 8) → draw DISCARD, reason `COMPLETES_PURE`.

2.6. **Fixture 2:** Hand A (`5H 6H 7H AS 2S 3S 9D 9C 9S KD KH KS 4C`, wildRank 8), top discard `KC` → draw DISCARD, reason `WINS_NOW`.

2.7. **Fixture 3:** With NORMAL profile (`pickThreshold=10`), gain exactly 10 → draw DISCARD, reason `DEADWOOD_REDUCTION`; gain 9 → draw STOCK, reason `DRAW_DECK`.

2.8. **Fixture 4:** Top discard changes nothing (gain 0, no pure completion, no win) → draw STOCK, reason `DRAW_DECK`.

---

## Requirement 3: Discard Decision with Declare Check

**While** the AI is in the DISCARD phase,  
**the system shall** declare if any of the 14 cards can be discarded to form a valid declaration, otherwise discard the card with the lowest combined score (deadwood + feed penalty - safe bonus),  
**so that** the AI never misses a win and balances deadwood minimisation with opponent card reading.

### Acceptance Criteria

3.1. `decideDiscard(view: AiView, profile: AiProfile, rng: Rng): DiscardDecision` returns `{ action: 'DISCARD' | 'DECLARE', cardId: string, reason: DiscardReason }`.

3.2. `DiscardReason` is one of: `'MIN_DEADWOOD'`, `'ISOLATED_HIGH_DUMP'`, `'FEED_AVOIDED'`, `'SAFE_DUMP'`, `'DECLARE'`, `'MISTAKE'`.

3.3. **RNG discipline:** The function calls `rng.next()` exactly once at the very start, on every path (including declare). Store the result. Use it only if `profile.mistakeRate > 0` after scoring is complete.

3.4. **Step 1 (declare check):** Call `discardOptions(view.hand, view.wildRank)` once. For entries where `deadwood === 0`, test whether `arrangeHand(option.rest, wildRank)` passes `evaluateDeclaration`. If any do, pick the highest-points such card (ties: lowest id) and return `{ action: 'DECLARE', cardId, reason: 'DECLARE' }`.

3.5. **Step 2 (score candidates):** For each `option` in `discardOptions`:
   - `deadwoodAfter = option.deadwood`
   - `feedRisk = 1` if any card id in `opponentPickedFromDiscardHistory` satisfies `isNearSameSuit(option.card, pickedCard, 2) || isSameRankOtherSuit(option.card, pickedCard)` when both cards are looked up; else 0
   - `safe = 1` if any of the last 3 card ids in `opponentDiscardedHistory` satisfies `isNearSameSuit(option.card, discardedCard, 2)` when both cards are looked up; else 0
   - `score = deadwoodAfter + profile.feedPenalty * feedRisk - profile.safeBonus * safe`
   - Record `{ option, score }`.

3.6. **Step 3 (choose):** Sort scored candidates by: `score` asc, then `option.points` desc, then `option.neighbourCount` asc, then `option.card.id` asc. The best is `candidates[0]`. If `mistakeRate > 0` and the stored rng value < `mistakeRate` and `candidates.length >= 2`, pick `candidates[1]` instead (reason `'MISTAKE'`).

3.7. **Step 4 (reason code):** Compute baseline candidates: same scoring with `feedPenalty = 0` and `safeBonus = 0`. Sort baseline using the same comparator. Let `baselineChoice = baseline[0]`. If `final.cardId !== baselineChoice.cardId`:
   - Recompute `feedRisk(baselineChoice)`.
   - If `feedRisk === 1`, reason is `'FEED_AVOIDED'`.
   - Otherwise reason is `'SAFE_DUMP'`.
Else if `isolated(final.card, view.hand, view.wildRank) && final.points >= 10`, reason is `'ISOLATED_HIGH_DUMP'`.
Otherwise reason is `'MIN_DEADWOOD'`.

3.8. **Fixture 5:** Hand A + `KC` drawn (14 cards) → `{ action: 'DECLARE', cardId: '4C', reason: 'DECLARE' }` (match by suit+rank).

3.9. **Fixture 6:** Isolated `KS` (10 points) and isolated `3C` (3 points) → `{ action: 'DISCARD', cardId: 'KS', reason: 'ISOLATED_HIGH_DUMP' }` (match by suit+rank).

3.10. **Fixture 7:** Isolated `10C` and `10H`, human picked `9C` from discard → `{ action: 'DISCARD', cardId: '10H', reason: 'FEED_AVOIDED' }` (match by suit+rank).

3.11. **Fixture 8:** Isolated `6D` and `6S`, human discarded `5S` last turn → `{ action: 'DISCARD', cardId: '6S', reason: 'SAFE_DUMP' }` (match by suit+rank).

3.12. **Fixture 9 (EASY profile):** Generate 1,000 decisions with two distinct candidates using the same seed for each run. Count how many times the second-best is chosen. Assert: within 15% ± 3% (binomial confidence interval).

3.13. **RNG discipline test:** Call `decideDiscard` twice with two separate `Rng` instances created from the same seed. After both calls, call `.next()` on each rng and assert the returned values are identical (proving both advanced by exactly 1 step).

---

## Requirement 4: Difficulty Profiles

**While** the user selects a difficulty,  
**the system shall** apply the corresponding profile to modify AI pick and discard thresholds,  
**so that** beginners can practice against a weaker opponent and advanced players face a stronger challenge.

### Acceptance Criteria

4.1. `AI_PROFILES` exports three profiles: `EASY`, `NORMAL`, `HARD`.

4.2. Each profile has fields: `name: string`, `pickThreshold: number`, `feedPenalty: number`, `safeBonus: number`, `mistakeRate: number`.

4.3. Profile values:
   - **EASY:** `name: 'Easy'`, `pickThreshold: 15`, `feedPenalty: 0`, `safeBonus: 0`, `mistakeRate: 0.15`
   - **NORMAL:** `name: 'Normal'`, `pickThreshold: 10`, `feedPenalty: 5`, `safeBonus: 2`, `mistakeRate: 0`
   - **HARD:** `name: 'Hard'`, `pickThreshold: 8`, `feedPenalty: 8`, `safeBonus: 3`, `mistakeRate: 0`

4.4. NORMAL is the default profile.

4.5. All three profiles complete decisions in under 150 ms per move (measured in `decideDiscard` with 14 cards, averaged over 100 runs).

---

## Requirement 5: Tell Events and Play Turn

**While** the AI makes a move,  
**the system shall** append `TellEvent` entries to `state.aiState.tellLog` and drive the engine via `reduce()` actions,  
**so that** the UI can display AI reasoning in training mode and post-game review.

### Acceptance Criteria

5.1. `TellEvent` is defined in `src/engine/types.ts` with fields: `turn: number`, `type: TellEventType`, `cardId: string`, `reason: string`, `reasonVisible: boolean`. `DrawReason` and `DiscardReason` live in `src/ai/types.ts` as string union types.

5.2. `playAiTurn(state: GameState, side: Player, profile: AiProfile, rng: Rng): GameState` (in `src/ai/play-turn.ts`) applies the draw decision, then the discard or declare decision, appends `TellEvent` entries to `state.aiState.tellLog`, and returns the updated state.

5.3. `TellEvent.turn` is set to `state.turnCount` **before** the action is applied.

5.4. When the AI draws from the discard pile, append `{ turn, type: 'PICK', cardId: topDiscard.id, reason: drawDecision.reason, reasonVisible: false }`.

5.5. When the AI discards, append `{ turn, type: 'DISCARD', cardId: discardDecision.cardId, reason: discardDecision.reason, reasonVisible: false }`.

5.6. When the AI declares, append `{ turn, type: 'DECLARE', cardId: discardDecision.cardId, reason: 'DECLARE', reasonVisible: false }`.

5.7. `playAiTurn` calls `reduce()` for each action: `DRAW_DECK` or `DRAW_DISCARD` (with `reason: drawDecision.reason`), then `DISCARD` or `DECLARE` (with `cardId` and `reason`). If any `reduce()` call returns `{ ok: false }`, throw an error.

5.8. `playAiTurn` never makes an invalid declaration. If `decideDiscard` returns `DECLARE`, the declaration must pass `evaluateDeclaration`.

5.9. The AI simulation harness uses `playAiTurn` for both sides. For the human seat, it calls `reduce({ type: 'AUTO_ARRANGE' })` before `DECLARE`.

---

## Requirement 6: Determinism and Side-Agnosticism

**While** the AI is making a decision,  
**the system shall** produce the same result for the same inputs regardless of platform, call order, or which seat the AI occupies,  
**so that** games are reproducible and AI-vs-AI simulations are reliable.

### Acceptance Criteria

6.1. `decideDraw` and `decideDiscard` are pure functions: same view, profile, and rng state → same output.

6.2. All AI functions sort the hand by `compareCardIds` before any loop or comparison.

6.3. The discard comparator (score, points, neighbourCount, id) is a single unit-tested function that never returns 0 for distinct cards (card ids are unique).

6.4. `decideDiscard` calls `rng.next()` exactly once per call, at the very start, for every profile and every path (including declare). The stored value is used only when `mistakeRate > 0` after scoring.

6.5. **Property test 1:** Calling `decideDraw` or `decideDiscard` twice with the same view, profile, and rng state returns identical results.

6.6. **Property test 2:** Shuffling `view.hand` before passing it to `decideDraw` or `decideDiscard` returns the same decision (same source/action, same cardId, same reason).

6.7. `buildAiView` works for both `side='ai'` and `side='human'`, allowing AI-vs-AI simulation.

6.8. **Golden games:** 10 seeded NORMAL-vs-NORMAL games (seeds 1000-1009) are recorded as fixtures: final turn count, winner, scores, hash of action list. The fixture values are recorded on first run, committed after review, and checked in subsequent runs. Any AI change that alters them requires an intentional fixture update.

---

## Requirement 7: AI-vs-AI Simulation and Quality Tests

**While** the AI is under test,  
**the system shall** run 100 seeded games per profile pairing in `pnpm test` and 1,000 in `pnpm test:sim`, validating correctness and reproducibility,  
**so that** illegal moves, invalid declarations, and information leaks are detected.

### Acceptance Criteria

7.1. **Simulation harness:** `runAiVsAi(seedStart: number, count: number, profileA: AiProfile, profileB: AiProfile): SimStats` (in `src/ai/simulation.ts`) runs `count` games starting with seeds `seedStart` to `seedStart + count - 1`, with AI playing both sides.

7.2. **Correctness assertions:** Every game must end by valid declaration or by the turn cap (`MAX_TURNS`). No game may end with an invalid declaration by the AI. No game may produce an illegal action (`reduce()` returning `{ ok: false }`).

7.3. **Reproducibility:** Running the same seed with the same profiles produces the same game (same winner, same final scores, same turn count).

7.4. **Stats returned:** `SimStats` includes `gamesPlayed`, `avgTurnCount`, `winRateByProfileA`, `winRateByProfileB`, `drawRate`, `pickupRate`.

7.5. **Tripwire:** If `drawRate` (turn-cap endings) exceeds 20%, the test fails and logs a warning.

7.6. **Test separation:** `pnpm test` runs 100 games total (e.g., 10 games × 10 seeds). `pnpm test:sim` runs 1,000 games per pairing. The 1,000-game test is tagged `sim` and excluded from default `pnpm test`.

7.7. **Performance:** The 1,000-game harness time budget is set from a measured baseline run on the development machine. Initial estimate: 60 seconds; adjust after first real run.

---

## Requirement 8: Integration with Reducer

**While** the game state transitions from one turn to the next,  
**the system shall** call `playAiTurn` from the UI or test harness and drive the engine through `reduce()` actions,  
**so that** the AI can execute a full turn without manual step-by-step actions.

### Acceptance Criteria

8.1. The reducer does **not** accept an `AI_TURN` action. The AI logic lives entirely in `src/ai` and calls `reduce()` to apply actions.

8.2. `playAiTurn(state, side, profile, rng)` is the entry point for a full AI turn. It returns the new `GameState` after draw + discard/declare.

8.3. The UI calls `playAiTurn` when it's the AI's turn, passing `state`, `'ai'`, the selected profile, and a `Rng` created from `state.seed + state.turnCount`.

8.4. The AI-vs-AI simulation harness calls `playAiTurn` for both sides, passing `'human'` or `'ai'` as the `side` parameter.

8.5. If the human seat declares in a simulation, the harness calls `reduce({ type: 'AUTO_ARRANGE' })` before `reduce({ type: 'DECLARE', cardId, reason })`.

---

## Cross-References

- **Engine functions:** `deadwood`, `bestPartition`, `bestDiscard`, `evaluateDeclaration`, `arrangeHand`, `classifyMeld`, `discardOptions`, `neighbourCount`, `isolated`, `compareCardIds` (from M1 and M1-engine-patch)
- **Engine actions:** `DRAW_DECK`, `DRAW_DISCARD`, `DISCARD`, `DECLARE`, `AUTO_ARRANGE`
- **Steering:** `.kiro/steering/ai-opponent.md`, `.kiro/steering/determinism.md`
- **Rules:** `.kiro/steering/rummy-rules.md` sections 2 (melds), 3 (declaration), 4 (deadwood), 5 (turn flow)

---

## Summary

8 requirements, 56 acceptance criteria. Every fixture from `ai-opponent.md` is captured (fixtures 1-9). Every determinism rule from `determinism.md` is enforced (properties, golden games, comparator rules, RNG discipline). The AI must be fair (AiView barrier, information-leak test with Object.keys and lint ban), pure (same inputs → same outputs), fast (150 ms per move, 1,000 games time budget), and correct (no invalid declarations, turn cap safety, tripwire for excessive draws). The AI drives the engine through `reduce()` actions, not a custom `AI_TURN` action.
