---
inclusion: fileMatch
fileMatchPattern: "src/ai/**"
---

# AI Opponent: Decision Rules

Rules and primitives come from `rummy-rules.md`. This file defines how the AI draws, discards and declares, and which "tells" it exposes so players can practise card reading.

---

## 1. Principles

1. **Fair.** The AI sees only what a human could see: its own hand, the full discard pile, the human's public discards and the human's pickups from the discard pile. It never sees the human's hand or the stock order. This is enforced by the `AiView` type.
2. **Pure and deterministic.** Decisions are pure functions. Any randomness comes from the seeded `rng` passed in.
3. **Side-agnostic.** The same logic can play either seat, which allows AI-vs-AI simulation tests.
4. **Honest tells.** The AI does not bluff in v1. Its public history is the tell, and each move carries a reason code for review.
5. **Isolated.** `src/ai` imports only from `src/engine`.

## 2. Inputs

```ts
interface AiView {
  hand: Card[];                           // 13 at draw time, 14 at discard time
  discardPile: Card[];                    // full pile, top card last
  opponentDiscardedHistory: Card[];       // human discards, oldest first
  opponentPickedFromDiscardHistory: Card[];
  wildRank: number;
  turnCount: number;
  stockCount: number;
}
function buildAiView(state: GameState, side: 'ai' | 'human'): AiView
```

## 3. Draw decision: `decideDraw(view, profile)`

```
current     = deadwood(hand13)
hadPure     = bestPartition(hand13).melds has a PURE_SEQUENCE
sim         = bestDiscard(hand13 + topDiscard)     // best 13 after drawing the top card
gain        = current - sim.deadwood
winsNow     = sim.deadwood == 0 and evaluateDeclaration(arrangeHand(sim.hand13).slots).valid
completesPure = !hadPure and sim.partition.melds has a PURE_SEQUENCE
```

Pick the discard pile **only if** `winsNow || completesPure || gain >= profile.pickThreshold`. Otherwise draw from the stock, so the AI does not leak information unnecessarily.

Returns `{ source: 'STOCK' | 'DISCARD', reason }` with reason one of `WINS_NOW`, `COMPLETES_PURE`, `DEADWOOD_REDUCTION`, `DRAW_STOCK`.

## 4. Discard decision: `decideDiscard(view, profile, rng)`

**Step 1: declare check.** For each of the 14 cards, remove it and test whether `arrangeHand(rest).slots` passes `evaluateDeclaration`. If any do, return `DECLARE` discarding the highest-point such card (ties: lowest id). The AI never makes an invalid declaration.

**Step 2: score every candidate** (lower is better):

```
rest          = hand14 minus c
deadwoodAfter = deadwood(rest)
feedRisk(c)   = 1 if c is same-suit within distance 2 of, or same rank as,
                any card in opponentPickedFromDiscardHistory, else 0
safe(c)       = 1 if c is same-suit within distance 2 of any of the opponent's
                last 3 discards, else 0
score(c)      = deadwoodAfter + profile.feedPenalty * feedRisk - profile.safeBonus * safe
```

**Step 3: choose.** Lowest score. Ties are broken in order by: higher `points`, then more isolated (fewer same-suit-near cards and no pair in hand), then lower card id.

**Step 4 (EASY only).** With probability `profile.mistakeRate`, pick the second-best candidate using `rng`.

**Reason code** (compared with the *baseline* choice, which is the best card ignoring feed and safe terms):
- final choice differs from baseline and baseline had `feedRisk = 1`: `FEED_AVOIDED`
- final choice differs from baseline otherwise: `SAFE_DUMP`
- chosen card is an isolated 10-pointer: `ISOLATED_HIGH_DUMP`
- otherwise: `MIN_DEADWOOD`

Returns `{ action: 'DISCARD' | 'DECLARE', cardId, reason }`.

## 5. Profiles (`src/ai/profiles.ts`)

| Profile | `pickThreshold` | `feedPenalty` | `safeBonus` | `mistakeRate` |
|---|---|---|---|---|
| EASY | 15 | 0 | 0 | 0.15 |
| NORMAL (default, matches the brief) | 10 | 5 | 2 | 0 |
| HARD | 8 | 8 | 3 | 0 |

## 6. Tells (card reading)

Every AI move appends a `TellEvent` to `aiState.tellLog`:

```ts
interface TellEvent {
  turn: number;
  type: 'PICK' | 'DISCARD' | 'DECLARE';
  cardId: string;
  reason: DrawReason | DiscardReason;
  reasonVisible: boolean;      // false during play unless "Show AI reasoning" is on
}
```

- The **public tell** is always visible: the card picked from the discard pile and the cards discarded (`pickedFromDiscardHistory`, `discardedHistory`).
- The **reason code** is hidden by default and revealed in post-game review, in the Card Reading drill's answer feedback, or live when the player turns on "Show AI reasoning" (training wheels).
- What the player should learn to infer (taught by the coach's SAFE and FEED patterns and by the `DRILL_CARD_READING` drills):
  - a **pickup** means the card or its neighbours help the AI, so avoid feeding that zone;
  - **repeated discards in one suit zone** mean the AI has abandoned it, so that zone is safer for you.

## 7. Public API

`buildAiView`, `decideDraw`, `decideDiscard`, `AI_PROFILES`, and `playAiTurn(state, profile, rng)` (applies draw, then discard or declare through the engine `reduce` and appends the tell events).

## 8. Fixtures (must exist as tests, wild rank 8)

Reference hand A (13 cards): `5H 6H 7H`, `AS 2S 3S`, `9D 9C 9S`, `KD KH KS`, `4C`. Its deadwood is 4.

| # | Scenario | Expected |
|---|---|---|
| 1 | No pure sequence, hand holds `5H 6H`, top discard `7H` (other cards non-interacting) | draw DISCARD, `COMPLETES_PURE` |
| 2 | Hand A, top discard `KC` | draw DISCARD, `WINS_NOW` (gain is only 4, so the win rule is what triggers it) |
| 3 | Gain exactly 10 vs gain 9 (NORMAL, built with a test helper) | DISCARD at 10, STOCK at 9 |
| 4 | Top discard changes nothing | draw STOCK, `DRAW_STOCK` |
| 5 | Hand A + `KC` drawn | `DECLARE`, discarding `4C` |
| 6 | Isolated `KS` and isolated `3C` | discard `KS`, `ISOLATED_HIGH_DUMP` |
| 7 | Isolated `10C` and `10H`; human picked `9C` from discard | discard `10H`, `FEED_AVOIDED` |
| 8 | Isolated `6D` and `6S`; human discarded `5S` last turn | discard `6S`, `SAFE_DUMP` |
| 9 | EASY profile, fixed seed | second-best choice in a known fraction of 1,000 seeded runs (within tolerance) |

## 9. Simulation and quality tests

- **AI-vs-AI harness:** run 1,000 seeded games per profile pairing. Assert: no illegal actions, no invalid declarations by the AI, every game ends by declaration or by the turn cap, and the same seed reproduces the same game.
- **Information-leak test:** for 100 random states, replacing the opponent's hand or reordering the stock must not change any AI decision.
- **Stats printed by the harness:** average game length, win rate by seat, draw (turn cap) rate, pickup rate. Initial tripwire: fail if the draw rate exceeds 20%, then tune after the first real run.
- **Performance:** `decideDiscard` on 14 cards must finish in under 150 ms.

## 10. Differences from the original brief

1. **Added `WINS_NOW`** to the pickup rule. The brief's "gain of 10 or completes a pure sequence" would make the AI ignore a card that lets it declare immediately.
2. **Feed and safe terms are weights in one score**, not only tie-breakers, so the AI will accept a small deadwood cost to avoid feeding the human. Weights live in profiles.
3. **Difficulty profiles** and **reason codes** are new, to support practice and post-game review.
4. **Turn cap:** a game that passes `MAX_TURNS` ends as a `DRAW` (see `rummy-rules.md`).
