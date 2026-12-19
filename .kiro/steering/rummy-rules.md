---
inclusion: always
---

# Rummy Rules: Source of Truth (13-Card, 3+3+3+4)

This file settles every ambiguity in the original product brief. If code, tests or other docs disagree with it, **this file wins**. To change a rule: edit this file first, then the fixtures/tests, then the code.

Notation used below: ranks `A 2 3 4 5 6 7 8 9 10 J Q K`, suits `H D C S` (hearts, diamonds, clubs, spades), `JK` = printed joker. Example: `10H` = ten of hearts.

---

## 1. Cards and decks

- Two 52-card decks plus 2 printed jokers (one per deck) = **106 cards**.
- Card ids: `deck1_hearts_6`, `deck2_spades_13`, `deck1_joker_0`, `deck2_joker_0`.
- Ranks: A=1, 2-10, J=11, Q=12, K=13. Printed joker rank = 0, suit = `"joker"`.
- **Ace is low (1) or high (14) inside a sequence, never both, and there is no wrap-around.** `A-2-3` and `Q-K-A` are valid; `K-A-2` is not.
- **Points:** A, K, Q, J, 10 = 10 each; 2-9 = face value; printed jokers and wild jokers = 0.
- **Wild joker:** `wildRank` (1-13) is picked by the seeded RNG at deal time (drills set it explicitly). Every non-printed card whose rank equals `wildRank` has `isWildJoker: true` and `points: 0`. Invariant: card flags must always agree with `state.wildRank`.
- Because there are two decks, **identical cards exist** (two `5H`). They have different ids but may never be used together where a rule needs distinct suits or distinct ranks.

## 2. Melds

Every meld has **3 or 4 cards**, no repeated card id, and at least `MIN_NATURAL_CARDS` (= 1) card playing as itself (an all-joker meld is invalid).

### 2.1 Natural vs substitute

A **joker** is a printed joker or a wild-rank card **acting as a substitute**. A wild-rank card is *natural* when the group is valid without substituting it. Always try the natural reading first.

### 2.2 Pure sequence

All cards are natural (no substitution), same suit, ranks strictly consecutive (Ace as 1 or 14). A wild-rank card is allowed only in its own natural position (`6H 7H 8H` with wild rank 7 is pure).

### 2.3 Impure sequence

At least one joker substitutes. Non-joker cards share one suit, have distinct ranks, and (trying Ace as 1, then as 14) occupy a span `max - min + 1 <= group size`. Jokers fill gaps or extend either end, staying within ranks 1-14.

### 2.4 Set

All non-joker cards have the same rank and **distinct suits**. Jokers fill the rest. Size 3 or 4.

### 2.5 Classification precedence (player-favoured)

A group that could count as more than one kind is classified in the player's favour:
`PURE_SEQUENCE` > `IMPURE_SEQUENCE` > `SET` > `INVALID`.
(Example: `9H JK JK` is an impure sequence, not a set, because that helps the declaration requirement.)

### 2.6 Fixture table (must exist as test data)

Default `wildRank = 8` unless stated.

| # | Cards | wildRank | Result | Why |
|---|-------|----------|--------|-----|
| 1 | 5H 6H 7H | 8 | PURE_SEQUENCE | consecutive, same suit |
| 2 | 6H 7H 8H | 7 | PURE_SEQUENCE | wild 7H sits in its natural place |
| 3 | AS 2S 3S | 8 | PURE_SEQUENCE | ace low |
| 4 | QD KD AD | 8 | PURE_SEQUENCE | ace high |
| 5 | JC QC KC AC | 8 | PURE_SEQUENCE | 4 cards, ace high |
| 6 | AH 2H 3H 4H | 8 | PURE_SEQUENCE | 4 cards, ace low |
| 7 | KS AS 2S | 8 | INVALID | no wrap-around |
| 8 | 5H 6S 7H | 8 | INVALID | mixed suits |
| 9 | 5H 5H 6H | 8 | INVALID | duplicate rank in a run |
| 10 | 5H JK 7H | 8 | IMPURE_SEQUENCE | joker = 6 |
| 11 | 6H 7D 9H | 7 | INVALID | 7D as joker leaves span 6-9 (4) in 3 cards |
| 12 | 6H 7D 8H | 7 | IMPURE_SEQUENCE | 7D substitutes for the 7 of hearts |
| 13 | KH AH JK | 8 | IMPURE_SEQUENCE | joker = Q (Q-K-A) |
| 14 | AH JK 3H | 8 | IMPURE_SEQUENCE | joker = 2 |
| 15 | KH JK 2H | 8 | INVALID | would need a wrap |
| 16 | JK JK 5H | 8 | IMPURE_SEQUENCE | one natural card is enough |
| 17 | JK JK JK | 8 | INVALID | no natural card |
| 18 | 9H JK JK | 8 | IMPURE_SEQUENCE | precedence rule 2.5 |
| 19 | 9H 9S 9D | 8 | SET | distinct suits |
| 20 | 9H 9S 9D 9C | 8 | SET | 4-card set |
| 21 | 9H 9S JK | 8 | SET | joker fills a suit |
| 22 | 9H 9H 9S | 8 | INVALID | duplicate suit |
| 23 | 9H 9S 10D | 8 | INVALID | different ranks |
| 24 | 7H 7S 7D | 7 | SET | natural sevens |
| 25 | 9H 9S 7D | 7 | SET | 7D substitutes |
| 26 | 5H 6H | 8 | INVALID | size 2 |
| 27 | 5H 6H 7H 8H 9H | 8 | INVALID | size 5 (trainer allows 3 or 4 only) |

## 3. Declaration

A hand can be declared when **13 cards remain after the finishing discard**, arranged as slots of sizes `[3, 3, 3, 4]`:

1. Slot sizes are exactly `[3,3,3,4]`.
2. Every slot is a valid meld (sequence or set).
3. At least one slot is a **pure sequence**.
4. At least **two slots are sequences** (pure + pure, or pure + impure).

Failure reasons (codes, never text; the UI/coach translates them):
`WRONG_SLOT_SIZES`, `INVALID_MELD` (with slot index), `NO_PURE_SEQUENCE`, `NEED_SECOND_SEQUENCE`.
If sizes are wrong, return only `WRONG_SLOT_SIZES`. Otherwise return every reason that applies.

> Observation: with melds of 3 or 4 cards, 13 = 3+3+3+4 is the **only** way to cover all 13 cards. So "deadwood = 0 plus the sequence requirements" is equivalent to a legal declaration.

| Slots (wild 8) | Result |
|---|---|
| [5H 6H 7H] [AS 2S 3S] [9D 9C 9S] [KD KH KS JK] | valid |
| [5H JK 7H] [AS 2S JK] [9D 9C 9S] [KD KH KS 8C] | `NO_PURE_SEQUENCE` |
| [5H 6H 7H] [9D 9C 9S] [KD KH KS] [2C 2D 2H 2S] | `NEED_SECOND_SEQUENCE` |
| [5H 6H 7H 9H] [AS 2S 3S] [9D 9C 9S] [KD KH KS] | `WRONG_SLOT_SIZES` |
| [5H 6H 8D] [AS 2S 3S] [9D 9C 9S] [KD KH KS KC] | `INVALID_MELD` (slot 1) |

## 4. Deadwood and scoring

**Deadwood** of a set of cards = the lowest total points of cards left outside a *countable meld set*, minimised over all choices.

- Candidate melds: any valid 3- or 4-card meld (2.2-2.4), disjoint.
- A chosen meld set is **countable** only if it contains at least one pure sequence, **and** sets / impure sequences are included only when the chosen set holds at least 2 sequences. (One pure sequence plus sets but no second sequence: the sets do not count.)
- If no countable meld set exists, deadwood = total points of all cards.
- `deadwood()` is uncapped (the AI uses it). `handScore() = min(80, deadwood())`.

**Round scoring (v1, no drops):**
- Valid declaration: declarer scores **0**, opponent scores `handScore(opponent 13 cards)`.
- **Invalid declaration: declarer scores 80**, opponent scores 0. The round ends (`GAME_OVER`) either way.

## 5. Turn flow and state

- Deal: seeded shuffle of 106 cards, 13 to each side, one card to the discard pile, `wildRank` from the RNG. Human moves first, `turnCount = 1`.
- `DRAW` phase: draw the top of the stock or the top of the discard pile into `drawnCard`; phase becomes `DISCARD`.
- `DISCARD` phase: the player may `SWAP` any two positions (slot cards and `drawnCard`), then either `DISCARD` the card in `drawnCard`, or `DECLARE` using `drawnCard` as the finishing discard.
- The AI performs draw and discard in one step. `turnCount` increases by 1 after the AI discards.
- Stock empty: reshuffle the discard pile except its top card, with seed `seed + reshuffleCount`.
- **Additive state fields** (beyond the brief's schema): `seed`, `reshuffleCount`, `currentPlayer: "human" | "ai"`, `humanDiscardedHistory: Card[]`, `humanPickedFromDiscardHistory: Card[]`, `aiDiscardedHistory: Card[]`, `aiPickedFromDiscardHistory: Card[]`, `aiState: { tellLog: TellEvent[] }`, `result: RoundResult | null`. The brief's fields keep their exact names.
- **Turn cap:** if `turnCount` exceeds `MAX_TURNS` (100), the round ends as a `DRAW` and both sides score `handScore` of their hand. This stops AI-vs-AI simulations from looping forever.
- Illegal actions never throw. The reducer returns `{ ok: false, error }` and leaves state untouched.

### Action and Position Types

```typescript
export type Action =
  | { type: "DRAW_DECK"; reason?: string }
  | { type: "DRAW_DISCARD"; reason?: string }
  | { type: "SWAP"; positionA: CardPosition; positionB: CardPosition }
  | { type: "DISCARD"; cardId?: string; reason?: string }
  | { type: "DECLARE"; cardId?: string; reason?: string }
  | { type: "AUTO_ARRANGE" };

export type CardPosition =
  | "drawn"
  | { slot: 0 | 1 | 2 | 3; index: number };
```

## 6. Canonical pattern primitives (engine exports these; coach uses them)

**Sequence outs of a same-suit consecutive pair (r, r+1):** the distinct cards that complete a pure 3-run: rank `r-1` if `r-1 >= 1`, and rank `r+2` if `r+2 <= 14` (14 = Ace).
- `5H 6H` -> `4H`, `7H` (2 outs)
- `AH 2H` -> `3H` (1 out)
- `KH AH` (ace high) -> `QH` (1 out)
- `2H 3H` -> `AH`, `4H` (2 outs); `QH KH` -> `JH`, `AH` (2 outs)

**Open-ended draw:** a same-suit consecutive pair with exactly 2 sequence outs.
**Edge draw:** exactly 1 sequence out.

**Triangle:** an open-ended pair `(s, r)(s, r+1)` plus a third card of a **different suit** with rank `r` or `r+1`.
Outs = 2 sequence outs + the 2 remaining suits of that third card's rank = **4 distinct cards**, each completing a 3-card meld. The two meld routes share a card, so only one can be completed.
Example: `6H 7H 6S` -> outs `5H`, `8H`, `6D`, `6C`.

**Live outs:** every distinct card exists twice. For a set of out cards, `liveOuts` returns `{ cards, copies }`: `copies` = sum over out cards of `max(0, 2 - copies visible)`, and `cards` = how many distinct out cards still have at least one unseen copy. Visible = own hand + discard pile + cards the opponent picked from the discard pile.

**Proximity helpers (`src/engine/proximity.ts`):** `isNearSameSuit(a, b, maxDistance)` is true when both cards share a suit and their rank distance is at most `maxDistance`, with Ace counting as 1 or 14 (the smaller distance wins); distance 0 (an identical card) counts. `isSameRankOtherSuit(a, b)` is true for equal ranks in different suits. Jokers are never near anything. The coach and the AI both import these.

Other coach patterns (deadwood trap, safe discard, feed alert) live in `coach-patterns.md`.

## 7. Constants (single source: `src/engine/constants.ts`)

```ts
export const SLOT_SIZES = [3, 3, 3, 4] as const;
export const DECK_COUNT = 2;
export const MIN_NATURAL_CARDS = 1;
export const INVALID_DECLARATION_PENALTY = 80;
export const MAX_HAND_SCORE = 80;
export const MAX_TURNS = 100;
```

## 8. Deliberate differences from the original brief

1. **Open-ended draws include 2-3 and Q-K.** The brief's `minRank > 2 and maxRank < 13` would call them edge draws, but because Ace plays low and high they have 2 outs (`A`/`4` and `J`/`A`).
2. **Triangle requires an open-ended pair**, so it always has exactly 4 outs. A pair on the edge plus a third card is not a Triangle.
3. **The 80-point trigger** was undefined in the brief. It is now: any failed declaration.
4. **Classification favours the player** (2.5), and wild-rank cards play naturally when that makes the group valid.
5. **All-joker melds are invalid** (`MIN_NATURAL_CARDS = 1`). Change the constant to 2 for stricter play.
6. **Meld sizes are 3 or 4 only**, so longer runs are not recognised as one meld.
7. **State schema extended** with the additive fields in section 5.
