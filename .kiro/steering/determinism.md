---
inclusion: fileMatch
fileMatchPattern: "src/{ai,engine}/**"
---
# Determinism Rules (AI and engine)

1. Decisions are pure: decide*(view, profile, rng) -> result. No module-level
   state, no caches that outlive a call, no Date/Math.random.
2. Sort first. Sort the hand by id with the shared comparator before any loop.
   Never depend on array order, object key order, Map/Set iteration order.
3. One total order for candidates, in ONE comparator function (unit-tested):
   score ascending, then points descending, then neighbourCount ascending,
   then id ascending. No two cards ever compare equal because ids are unique.
4. Integers only. All scores are whole numbers; no floating-point comparisons.
5. Exact definitions:
   - isolated(c): no other hand card d with isNearSameSuit(c,d,2) and none
     with isSameRankOtherSuit(c,d). Jokers and wild-rank cards are never isolated.
   - neighbourCount(c): number of other hand cards d with
     isNearSameSuit(c,d,2) or isSameRankOtherSuit(c,d).
   - recent discards = the LAST 3 entries of opponentDiscardedHistory.
   - feedRisk uses ALL entries of opponentPickedFromDiscardHistory.
6. RNG discipline: decideDiscard calls rng.next() EXACTLY ONCE per call, for
   every profile, and uses it only when mistakeRate > 0. This keeps later random
   numbers identical when the profile changes.
7. Reason codes come from the same computed data as the choice. The baseline
   choice = the same sorted candidates with feedPenalty = safeBonus = 0.
8. Never mutate inputs. All view fields are readonly.
9. Information barrier: AiView has no field for the opponent's hand or the
   stock order. A test replaces those with random values and expects the same
   decision.
10. All meld, deadwood and declaration logic comes from src/engine. src/ai
    must not contain its own rule code.

## How to work
- Write the type signatures first, then the comparator, then the tests, then
  the logic.
- Order of tests: fixtures from ai-opponent.md, then properties, then simulation.
- Required properties: same view twice -> same decision; hand in any order ->
  same decision; rng untouched except the single next() call.
- Golden games: record 10 seeded NORMAL-vs-NORMAL games (final turn count,
  winner, scores, hash of the action list) as fixtures. Any AI change that
  alters them must be a conscious update.