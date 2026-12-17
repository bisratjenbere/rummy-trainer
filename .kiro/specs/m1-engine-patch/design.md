# M1-Engine-Patch: Design

## Overview

Four engine utilities and one action to support the AI opponent. `getPoints` and `isWild` derive card points and wild status from wildRank. `discardOptions` returns all 14 discard candidates with their resulting deadwood, sorted by a total order. `neighbourCount` and `isolated` measure card connectivity for discard heuristics. `AUTO_ARRANGE` applies the best 3+3+3+4 partition to `humanSlots` via the reducer.

---

## 1. getPoints and isWild

### getPoints

**Input:** `card: Card`, `wildRank: number` (1-13)

**Output:** `number` (card points)

**Algorithm:**

1. If `card.isPrintedJoker`, return `0`.
2. If `card.rank === wildRank`, return `0` (wild joker).
3. If `card.rank === 1` or `card.rank >= 10`, return `10` (A, 10, J, Q, K).
4. Otherwise, return `card.rank` (2-9 face value).

### isWild

**Input:** `card: Card`, `wildRank: number` (1-13)

**Output:** `boolean`

**Algorithm:**

1. Return `card.rank === wildRank && !card.isPrintedJoker`.

**Testing:**
- Fixture: printed joker with wildRank 8 → `getPoints = 0`, `isWild = false`.
- Fixture: `8H` with wildRank 8 → `getPoints = 0`, `isWild = true`.
- Fixture: `KS` with wildRank 8 → `getPoints = 10`, `isWild = false`.
- Fixture: `5D` with wildRank 8 → `getPoints = 5`, `isWild = false`.
- Property test: same card and wildRank → same result.

---

## 2. discardOptions

### Algorithm

**Input:** `cards14: Card[]` (exactly 14), `wildRank: number` (1-13)

**Output:** `DiscardOption[]` (14 entries, sorted)

**Steps:**

1. Assert `cards14.length === 14`. Throw if not.
2. Sort `cards14` by `compareCardIds` to ensure deterministic order.
3. For each card `c` in `sorted`:
   - Compute `rest = sorted.filter(d => d.id !== c.id)` (13 cards, already sorted).
   - Call `partition = bestPartition(rest, wildRank)`.
   - Compute `deadwood = partition.deadwood`.
   - Compute `points = getPoints(c, wildRank)`.
   - Compute `neighbourCount = neighbourCount(c, cards14, wildRank)`.
   - Push `{ card: c, rest, partition, deadwood, points, neighbourCount }`.
4. Sort options by: `deadwood` asc, then `points` desc, then `neighbourCount` asc, then `card.id` asc.
5. Return sorted options.

**Type:**

```ts
export interface DiscardOption {
  readonly card: Card;
  readonly rest: readonly Card[];
  readonly partition: Partition;
  readonly deadwood: number;
  readonly points: number;
  readonly neighbourCount: number;
}
```

**Comparator:**

```ts
function compareOptions(a: DiscardOption, b: DiscardOption): number {
  if (a.deadwood !== b.deadwood) return a.deadwood - b.deadwood;
  if (a.points !== b.points) return b.points - a.points; // higher points first
  if (a.neighbourCount !== b.neighbourCount) return a.neighbourCount - b.neighbourCount;
  return a.card.id < b.card.id ? -1 : 1; // ids are unique
}
```

**Performance:** 14 calls to `bestPartition`, each ~2.5 ms (M1 audit). Total ~35 ms, well under 100 ms.

**Testing:**
- Fixture: 14-card hand, wildRank 8. First entry matches `bestDiscard`. All 14 entries present, sorted correctly.
- Property test: shuffle `cards14` before calling → same result (same first card id).
- Performance test (tagged `perf`): average over 10 runs < 100 ms.

---

## 3. neighbourCount and isolated

### neighbourCount

**Input:** `card: Card`, `hand: Card[]`, `wildRank: number`

**Output:** `number` (count of neighbors)

**Algorithm:**

1. Initialize `count = 0`.
2. For each `d` in `hand`:
   - If `d.id === card.id`, skip (don't count self).
   - If `isNearSameSuit(card, d, 2) || isSameRankOtherSuit(card, d)`, increment `count`.
3. Return `count`.

**Edge cases:**
- If `card` is not in `hand`, count all matching cards.
- If `hand` is empty, return 0.

### isolated

**Input:** `card: Card`, `hand: Card[]`, `wildRank: number`

**Output:** `boolean`

**Algorithm:**

1. If `card.isPrintedJoker || card.rank === wildRank`, return `false` (jokers are never isolated).
2. Return `neighbourCount(card, hand, wildRank) === 0`.

**Testing:**
- Fixture: `KS` alone in a hand of unrelated cards → `neighbourCount = 0`, `isolated = true`.
- Fixture: `6H 7H 8H` → each card has `neighbourCount = 2`, `isolated = false`.
- Fixture: printed joker alone → `neighbourCount = 0`, `isolated = false`.
- Fixture: wild-rank card alone → `neighbourCount = 0`, `isolated = false`.
- Property test: `hand` in any order → same result.

---

## 4. AUTO_ARRANGE Action

### Algorithm

**Input:** `state: GameState`, `action: { type: 'AUTO_ARRANGE' }`

**Output:** `ActionResult`

**Steps:**

1. If `state.result !== null`, return `{ ok: false, error: 'GAME_OVER' }`.
2. Flatten `humanSlots` into an array: `flat = state.humanSlots.flat()`.
3. If `state.drawnCard !== null`:
   - `cards13 = flat` (should be 13).
   - Call `arranged = arrangeHand(cards13, state.wildRank)`.
   - `newSlots = arranged.slots`.
   - `newDrawnCard = state.drawnCard` (unchanged).
4. Else:
   - `cards13 = flat` (should be 13).
   - Call `arranged = arrangeHand(cards13, state.wildRank)`.
   - `newSlots = arranged.slots`.
   - `newDrawnCard = null`.
5. Return `{ ok: true, state: { ...state, humanSlots: newSlots, drawnCard: newDrawnCard } }`.

**Edge cases:**
- If `flat.length !== 13 && flat.length !== 14`, the reducer trusts `arrangeHand` to handle (or throw).
- `AUTO_ARRANGE` does not change `phase`, `currentPlayer`, `turnCount`, or any AI state.

**Testing:**
- Fixture: 13-card `humanSlots` with sub-optimal arrangement → `AUTO_ARRANGE` → slots match `arrangeHand` output.
- Fixture: 14 cards (13 in slots + drawnCard) → `AUTO_ARRANGE` → slots rearranged, `drawnCard` unchanged.
- Error case: `state.result !== null` → `{ ok: false, error: 'GAME_OVER' }`.

---

## 5. File Organization

**New files:**
- `src/engine/card-helpers.ts`: exports `getPoints`, `isWild`.
- `src/engine/discard-options.ts`: exports `discardOptions`, `neighbourCount`, `isolated`, `DiscardOption` type.
- `src/engine/__tests__/card-helpers.test.ts`: fixtures and properties.
- `src/engine/__tests__/discard-options.test.ts`: fixtures, properties, performance.

**Modified files:**
- `src/engine/reducer.ts`: add `AUTO_ARRANGE` case in the `reduce` switch.
- `src/engine/types.ts`: add `DiscardOption` interface.
- `src/engine/index.ts`: re-export `getPoints`, `isWild`, `discardOptions`, `neighbourCount`, `isolated`, `DiscardOption`.

**No changes to:**
- `bestPartition`, `bestDiscard`, `arrangeHand`, `isNearSameSuit`, `isSameRankOtherSuit`, `compareCardIds` (unchanged from M1).

---

## 6. Edge Cases

### discardOptions

- **Fewer/more than 14 cards:** Throw `Error('discardOptions requires exactly 14 cards')`.
- **Empty hand:** Cannot happen (14 cards required).
- **All tied deadwood:** Sort by points, then neighbourCount, then id.

### neighbourCount

- **Card not in hand:** Count all matching neighbors (valid use case).
- **Empty hand:** Return 0.
- **Wild-rank card:** Count neighbors normally, but `isolated` returns `false`.

### isolated

- **Jokers:** Always `false`.
- **Wild-rank cards:** Always `false`.
- **High card with no neighbors:** `true` (e.g., isolated `KS`).

### AUTO_ARRANGE

- **Game over:** Return error, do not rearrange.
- **Wrong player:** No validation (action is side-agnostic).
- **14 cards in slots:** `arrangeHand` expects 13 or 14; if 14 in slots and no drawnCard, the reducer trusts `arrangeHand` to handle (it will treat the 14th as drawnCard).

---

## 7. Testing Strategy

### Fixtures

- `discardOptions`: 14-card hand, verify first entry matches `bestDiscard`, all 14 entries present, sorted.
- `neighbourCount`: hands with connected/isolated cards, verify counts.
- `isolated`: jokers, wild-rank cards, isolated high cards.
- `AUTO_ARRANGE`: 13-card and 14-card cases, game-over case.

### Properties

- `discardOptions`: shuffle input → same result (same first card id).
- `neighbourCount` / `isolated`: shuffle hand → same result.

### Performance

- `discardOptions`: average over 10 runs < 100 ms (tagged `perf`).

---

## 8. Summary

Four pure functions and one action. `getPoints` and `isWild` derive points and wild status from wildRank. `discardOptions` returns 14 sorted candidates in ~35 ms. `neighbourCount` and `isolated` are simple helpers. `AUTO_ARRANGE` applies the best partition to `humanSlots` via the reducer. All extend `src/engine` without modifying M1 logic.
