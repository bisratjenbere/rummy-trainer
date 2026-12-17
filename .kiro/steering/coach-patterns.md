---
inclusion: fileMatch
fileMatchPattern: "src/coach/**"
---

# X-Ray Coach: Pattern Definitions

Rules and engine primitives come from `rummy-rules.md`. This file defines what the coach detects, how it ranks hints, and which messages it emits. Messages live in `coach.en.json` / `coach.am.json` (merged into `messages/en.json` and `messages/am.json` under the `coach` namespace).

---

## 1. Principles

1. **Pure and deterministic.** Same input gives the same report. No randomness, no clock.
2. **Fair.** The coach reads only what the human can see: their own hand, the discard pile, and the AI's public `discardedHistory` and `pickedFromDiscardHistory`. It never reads `aiState.hand` or the stock order. The `CoachInput` type has no field for them, so it cannot.
3. **Codes, not text.** The coach emits `{ key, params }`. The UI translates it.
4. **Teach the why.** Every hint names the pattern and the reason, not just "discard this".
5. **Fast.** `analyze()` runs after every state change and must finish in under 10 ms.
6. **Isolated.** `src/coach` imports only from `src/engine`.

## 2. Types

```ts
type PatternId =
  | 'PURE_SEQUENCE_LOCK' | 'PURE_SEQUENCE_MISSING' | 'MELD_READY_TO_GROUP'
  | 'TRIANGLE' | 'OPEN_ENDED' | 'EDGE_DRAW' | 'DEAD_DRAW'
  | 'DEADWOOD_TRAP' | 'SAFE_DISCARD' | 'FEED_ALERT';

type Severity = 'good' | 'info' | 'warning' | 'danger';

interface CardRef { id: string; suit: Suit; rank: number }

interface CoachHint {
  patternId: PatternId;
  severity: Severity;
  priority: number;                 // higher = shown first
  cardIds: string[];
  key: string;                      // i18n key under "coach"
  params: Record<string, string | number | CardRef | CardRef[]>;
}

interface CardBadge { cardId: string; patternId: PatternId; token: BadgeToken; labelKey: string }

interface CoachReport { hints: CoachHint[]; badges: Record<string, CardBadge[]> }

interface CoachInput {
  phase: 'DRAW' | 'DISCARD' | 'GAME_OVER';
  turnCount: number;
  wildRank: number;
  slots: [Card[], Card[], Card[], Card[]];
  drawnCard: Card | null;
  discardPile: Card[];
  aiDiscardedHistory: Card[];
  aiPickedFromDiscardHistory: Card[];
}

function analyze(input: CoachInput, prev?: CoachReport): CoachReport
```

Hints are sorted by `priority` descending, then `patternId`, then joined `cardIds`, so output order is stable.

## 3. Shared pre-computation

- `allCards` = the 13 slot cards plus `drawnCard` (if any).
- A slot is a **meld slot** when `classifyMeld(slot) !== INVALID`. Its ids are **locked**.
- **Free cards** = `allCards` minus locked cards (the drawn card is free until placed).
- **Candidates** (only in `DISCARD` phase) = free cards. Locked cards are never suggested for discard.
- **Visible cards** for out counting = `allCards` + `discardPile` + `aiPickedFromDiscardHistory` (the opponent's pickups are known to be in their hand).

## 4. Patterns

### 4.1 PURE_SEQUENCE_LOCK (good)
- **Detect:** any slot classified `PURE_SEQUENCE`.
- **Badge:** `lock` on every card of that slot.
- **Hint:** only when `prev` had no lock (celebrate once). Key `tip_pure_locked`, params `{ cards }`.
- **Lesson:** a pure sequence protects you from the 80-point penalty and unlocks declaring.

### 4.2 PURE_SEQUENCE_MISSING (warning, priority 90)
- **Detect:** no slot is a pure sequence **and** `bestPartition(allCards)` contains no pure sequence.
- **Hint:** key `tip_pure_missing`. No badge.
- **Lesson:** build the pure sequence first; without it you cannot declare and a loss counts your whole hand.

### 4.3 MELD_READY_TO_GROUP (info, priority 35)
- **Detect:** a meld in `bestPartition(allCards).melds` whose cards are not all in one slot of the right size.
- **Hint:** key `tip_meld_ready`, params `{ cards, meldType }` where `meldType` is a `meld_*` key.
- **Lesson:** the cards already form a meld; the player only needs to organise them.

### 4.4 TRIANGLE (good, priority 50)
- **Detect:** engine `countOuts` over free cards (see `rummy-rules.md` section 6): open-ended same-suit pair plus a different-suit card of rank r or r+1. Exactly 4 outs.
- **Badge:** `triangle` on the 3 cards.
- **Hint:** if `live.cards === 4` key `tip_triangle`; if 1-3 key `tip_triangle_live`, params `{ cards, live }`. If `live.cards === 0` emit DEAD_DRAW instead.
- **Lesson:** four different cards complete this group, so do not break it.

### 4.5 OPEN_ENDED (good, priority 40)
- **Detect:** free same-suit consecutive pair with exactly 2 sequence outs, **not** part of a Triangle.
- **Badge:** `open-ended`.
- **Hint:** key `tip_open_ended`, params `{ cards, out1, out2 }`. If both outs are fully seen, emit DEAD_DRAW instead.
- **Lesson:** twice as strong as an edge draw. Note `2-3` and `Q-K` count as open-ended (Ace plays low and high).

### 4.6 EDGE_DRAW (info, priority 20)
- **Detect:** free same-suit pair with exactly 1 sequence out (`A-2`, `K-A`).
- **Badge:** `edge` (muted). **Hint:** key `tip_edge_draw`, params `{ cards, out1 }`.

### 4.7 DEAD_DRAW (warning, priority 60)
- **Detect:** a Triangle, open-ended or edge draw whose outs are all fully seen (`live.cards === 0`).
- **Hint:** key `tip_dead_draw`, params `{ cards }`. **Lesson:** count the cards that are gone; a draw with no live outs is deadwood.

### 4.8 DEADWOOD_TRAP (danger, priority 70; 80 on turns 1-3)
A card is a trap when **all** of these hold:
1. It is a free card.
2. It is not a printed or wild joker.
3. `points === 10` (A, K, Q, J, 10).
4. No other card in `allCards` is same-suit and within distance 2 (`isNearSameSuit(a, b, 2)`, Ace counts as 1 or 14).
5. No other card in `allCards` has the same rank in a different suit (no pair).

- **Badge:** `danger`.
- **Hint:** `turnCount <= 3` severity `danger`, key `tip_high_trap`; later severity `warning`, key `tip_high_trap_late`. Params `{ card }`.
- **Lesson:** ditch isolated 10-pointers early, before the opponent declares.

### 4.9 SAFE_DISCARD (good, priority 45, DISCARD phase only)
- **Detect:** a candidate is same-suit and within distance 2 of any of the AI's **last 3** discards (`aiDiscardedHistory`, most recent last).
- **Badge:** `safe`. **Hint:** key `tip_safe_discard`, params `{ card, oppCard }` where `oppCard` is the most recent matching AI discard.
- **Lesson:** the opponent has abandoned that zone, so a discard there is unlikely to help them.

### 4.10 FEED_ALERT (danger, priority 80, DISCARD phase only)
- **Detect:** a candidate is same-suit within distance 2 of, or has the same rank as, **any** card in `aiPickedFromDiscardHistory` (distance 0, an identical card, counts; this is deliberately conservative).
- **Badge:** `feed`. **Hint:** key `tip_feed_alert`, params `{ card, oppCard }`.
- **Overlap with SAFE:** feed risk wins. If the candidate also qualifies as safe, emit key `tip_feed_overrides_safe` instead and show only the `feed` badge.
- **Lesson:** a pickup reveals what the opponent is building; do not hand them the missing card.

## 5. Priority, limits and badges

| Pattern | Severity | Priority | Badge token |
|---|---|---|---|
| PURE_SEQUENCE_MISSING | warning | 90 | none |
| FEED_ALERT | danger | 80 | `feed` |
| DEADWOOD_TRAP (turns 1-3) | danger | 80 | `danger` |
| DEADWOOD_TRAP (later) | warning | 70 | `danger` |
| DEAD_DRAW | warning | 60 | none |
| TRIANGLE | good | 50 | `triangle` |
| SAFE_DISCARD | good | 45 | `safe` |
| OPEN_ENDED | good | 40 | `open-ended` |
| MELD_READY_TO_GROUP | info | 35 | none |
| EDGE_DRAW | info | 20 | `edge` |
| PURE_SEQUENCE_LOCK | good | 10 | `lock` |

- The UI shows the **top 3 hints**; the report still contains all of them.
- A card may carry up to 2 badges. Display precedence: `feed` > `danger` > `triangle` > `open-ended` > `safe` > `edge` > `lock`.
- Deduplicate hints by `patternId` + sorted `cardIds`.

## 6. Coach modes (UI filters the report; the analyzer always computes everything)

| Mode | Badges | Hints | Used for |
|---|---|---|---|
| `FULL` | yes | yes | learning in free play |
| `LIGHT` | yes | no | practising explanations yourself |
| `HIDDEN` | no | no | drills and self-tests (feedback appears after the answer) |

## 7. Visual tokens and accessibility

| Token | Look | Icon (never colour alone) |
|---|---|---|
| `lock` | green outline | padlock |
| `triangle` | blue glow | triangle |
| `open-ended` | teal pulse | two arrows |
| `edge` | grey outline | one arrow |
| `danger` | red outline | warning sign |
| `safe` | green shield | shield |
| `feed` | orange outline | alert dot |

- Every badge has an `aria-label` from its `badge_*` key.
- `prefers-reduced-motion` turns glows and pulses into static outlines.
- Contrast: badge colours must meet WCAG AA against both card faces.

## 8. Fixtures (must exist as tests)

| # | Scenario | Expected |
|---|---|---|
| 1 | Free `5H 6H`, nothing near | OPEN_ENDED, outs `4H` `7H` |
| 2 | Free `AH 2H` | EDGE_DRAW, out `3H` |
| 3 | Free `2H 3H` | OPEN_ENDED, outs `AH` `4H` |
| 4 | Free `6H 7H 6S`, nothing seen | TRIANGLE, outs `5H 8H 6D 6C`, `live.cards = 4`, key `tip_triangle` |
| 5 | Same as 4, both copies of `8H` in the discard pile | TRIANGLE, `live.cards = 3`, key `tip_triangle_live` |
| 6 | Same as 4, all copies of all four outs visible | DEAD_DRAW, no TRIANGLE hint |
| 7 | Isolated `KS`, turn 2 | DEADWOOD_TRAP, danger, `tip_high_trap` |
| 8 | Isolated `KS`, turn 6 | DEADWOOD_TRAP, warning, `tip_high_trap_late` |
| 9 | `KS` with `QS` in hand | no trap |
| 10 | `KS` with `KH` in hand | no trap (pair) |
| 11 | `KS` with `10S` only | trap (distance 3) |
| 12 | `AS` with `QS` in hand | no trap (Ace high, distance 2) |
| 13 | Isolated wild-rank card or printed joker | no trap |
| 14 | Card inside a valid meld slot | never a trap, never a candidate |
| 15 | AI discarded `9D` last turn; candidate `10D` | SAFE_DISCARD |
| 16 | AI discarded `9D` 4 turns ago (not in last 3); candidate `10D` | no safe hint |
| 17 | AI picked `6H` from discard; candidate `7H` | FEED_ALERT |
| 18 | AI picked `6H`; candidate `6S` | FEED_ALERT (same rank) |
| 19 | AI picked `6H`; candidate `9H` | no feed alert |
| 20 | Candidate qualifies as safe and as feed | FEED_ALERT with `tip_feed_overrides_safe`, only `feed` badge |
| 21 | No slot is a pure sequence, none can be formed | PURE_SEQUENCE_MISSING |
| 22 | Valid pure sequence appears after a move (`prev` had none) | PURE_SEQUENCE_LOCK hint once |
| 23 | Cards that form a meld sit in different slots | MELD_READY_TO_GROUP |

**Property tests:**
- Shuffling the order of cards within slots or the discard history ordering rules never changes the set of hints.
- Replacing `aiState.hand` with random cards gives an identical report (the coach cannot see it).
- Same input twice gives byte-identical output.

## 9. Differences from the original brief

1. **Open-ended includes 2-3 and Q-K** (see `rummy-rules.md` section 8).
2. **Added** `PURE_SEQUENCE_MISSING`, `MELD_READY_TO_GROUP`, `EDGE_DRAW` and `DEAD_DRAW` so the coach also teaches "build the pure sequence first", "organise melds" and "count the dead cards".
3. **Live-out counting** includes cards the opponent picked up from the discard pile.
4. **Feed risk overrides safe** when both apply.
5. **Coach modes** let drills hide cues so the player must see the pattern unaided.
6. **Amharic strings need review by a native speaker** before release; keep a `needsReview` list in CI until they are signed off.
