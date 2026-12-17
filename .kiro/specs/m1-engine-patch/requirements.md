# M1-Engine-Patch: Requirements

## Overview

Before implementing the AI opponent (M1.5), the engine needs utility functions for discard candidate analysis, card neighborhood helpers, and a new `AUTO_ARRANGE` action. The `discardOptions` function sorts all 14 discard candidates by a total order, `neighbourCount` and `isolated` help score discard choices, and `AUTO_ARRANGE` applies the best 3+3+3+4 partition to `humanSlots`.

These functions and the action are pure, deterministic, and tested first. They extend `src/engine` without changing existing M1 functions.

---

## Requirement 1: Discard Options

**While** the AI is scoring discard candidates,  
**the system shall** return all 14 options sorted by deadwood (asc), points (desc), neighbourCount (asc), id (asc),  
**so that** the AI can iterate in priority order without recomputing deadwood.

### Acceptance Criteria

1.1. `discardOptions(cards14: Card[], wildRank: number): DiscardOption[]` accepts exactly 14 cards. Throw if count ≠ 14.

1.2. Each `DiscardOption` has:
```ts
{
  card: Card;
  rest: Card[];           // the other 13, sorted by compareCardIds
  partition: Partition;   // bestPartition(rest, wildRank)
  deadwood: number;       // partition.deadwood
  points: number;         // 0 if card.rank === wildRank or isPrintedJoker; else A/K/Q/J/10=10, 2-9=rank
  neighbourCount: number; // neighbourCount(card, cards14, wildRank)
}
```

1.3. The result is sorted by: `deadwood` asc, then `points` desc, then `neighbourCount` asc, then `card.id` asc.

1.4. The first entry matches `bestDiscard(cards14, wildRank)` (same card).

1.5. The function sorts `cards14` by `compareCardIds` before processing, ensuring deterministic output regardless of input order.

1.6. Performance: completes in under 100 ms for 14 cards.

---

## Requirement 2: Card Neighborhood Helpers

**While** the AI is evaluating card isolation,  
**the system shall** count same-suit-near and same-rank cards,  
**so that** the AI can prefer discarding isolated high cards.

### Acceptance Criteria

2.1. `neighbourCount(card: Card, hand: Card[], wildRank: number): number` returns the count of **other** cards `d` in `hand` where `isNearSameSuit(card, d, 2) || isSameRankOtherSuit(card, d)`.

2.2. `isolated(card: Card, hand: Card[], wildRank: number): boolean` returns `neighbourCount(card, hand, wildRank) === 0 && !card.isPrintedJoker && card.rank !== wildRank`.

2.3. Jokers (printed or wild) are never isolated. Wild-rank cards acting as jokers have `neighbourCount = 0` but `isolated = false`.

2.4. If `card` appears in `hand`, it is **not** counted as its own neighbor.

2.5. Property test: `hand` in any order returns the same `neighbourCount` and `isolated` result.

---

## Requirement 3: AUTO_ARRANGE Action

**While** the human player is about to declare from the UI,  
**the system shall** apply the best 3+3+3+4 partition to `humanSlots` via an action,  
**so that** the UI can offer a one-click arrange button and the AI simulation harness can test human-seat declares.

### Acceptance Criteria

3.1. The reducer accepts action `{ type: 'AUTO_ARRANGE' }`.

3.2. If `state.phase === 'GAME_OVER'`, return `{ ok: false, error: 'GAME_OVER' }`.

3.3. Otherwise:
   - Flatten `humanSlots` into 13 cards (or 14 if `drawnCard` is set).
   - If 13 cards, call `arrangeHand(cards, wildRank)` to get new slots.
   - If 14 cards, keep `drawnCard` unchanged, call `arrangeHand(first 13, wildRank)` to get new slots.
   - Return `{ ok: true, state: { ...state, humanSlots: newSlots } }`.

3.4. `AUTO_ARRANGE` does not change `phase`, `currentPlayer`, `turnCount`, or `drawnCard`.

3.5. The AI simulation harness uses `AUTO_ARRANGE` before dispatching a human-seat `DECLARE` action.

---

## Requirement 4: Card Point and Wild Helpers

**While** the AI or engine functions are computing card points,  
**the system shall** provide pure helper functions to derive points and wild status from wildRank,  
**so that** code never trusts stale card flags.

### Acceptance Criteria

4.1. `getPoints(card: Card, wildRank: number): number` returns:
   - `0` if `card.isPrintedJoker` is true
   - `0` if `card.rank === wildRank`
   - `10` if `card.rank === 1` (Ace) or `card.rank >= 10` (10, J, Q, K)
   - `card.rank` otherwise (2-9 return face value)

4.2. `isWild(card: Card, wildRank: number): boolean` returns `card.rank === wildRank && !card.isPrintedJoker`.

4.3. Both functions are pure, deterministic, and handle all card types (suited cards, printed jokers, wild jokers).

4.4. `getPoints` is used in `discardOptions` to compute the `points` field.

4.5. Property test: calling `getPoints` and `isWild` with the same card and wildRank always returns the same result.

---

## Cross-References

- **Engine functions:** `bestPartition`, `bestDiscard`, `arrangeHand`, `isNearSameSuit`, `isSameRankOtherSuit`, `compareCardIds` (from M1)
- **Steering:** `.kiro/steering/determinism.md` (sort first, one total order)
- **Rules:** `.kiro/steering/rummy-rules.md` sections 4 (deadwood), 6 (proximity helpers)

---

## Summary

4 requirements, 20 acceptance criteria. `discardOptions` returns all 14 candidates sorted by a total order (< 100 ms). `neighbourCount` and `isolated` are deterministic card neighborhood helpers. `AUTO_ARRANGE` applies the best partition to `humanSlots` without changing the drawn card. `getPoints` and `isWild` derive card points and wild status from wildRank. All functions are pure, tested first, and extend `src/engine` without modifying M1 logic.
