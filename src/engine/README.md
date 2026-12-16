# Rummy Engine

Headless rule engine for 13-Card Rummy (3+3+3+4) with deterministic game logic, optimized deadwood calculation, and AI pattern primitives.

## Overview

This engine implements the complete rule set for 13-card Rummy with two 52-card decks plus 2 printed jokers (106 cards total). All game logic is pure TypeScript with no React, Next.js, or non-deterministic functions. Games are fully reproducible from a seed.

For complete rule details, see [rummy-rules.md](../../.kiro/steering/rummy-rules.md).

## Public API

### Cards and Decks

#### `createDecks(): readonly Card[]`
Creates 106 cards (2 decks × 52 suited cards + 2 printed jokers).

```typescript
import { createDecks, applyWildRank } from './cards';

const cards = createDecks();
console.log(cards.length); // 106

const withWildRank = applyWildRank(cards, 7);
// All 7s now have isWildJoker: true, points: 0
```

#### `applyWildRank(cards, wildRank): readonly Card[]`
Sets wild joker flags and updates points for cards matching the wild rank.

---

### Random Number Generation

#### `createRng(seed): Rng`
Creates a deterministic PRNG using Mulberry32.

```typescript
import { createRng, shuffle } from './rng';

const rng = createRng(12345);
const cards = createDecks();
const shuffled = shuffle(cards, rng);
```

#### `shuffle<T>(items, rng): readonly T[]`
Fisher-Yates shuffle using seeded RNG.

---

### Meld Validation

#### `isPureSequence(cards, wildRank): boolean`
Checks if cards form a pure sequence (all natural, same suit, consecutive ranks).

```typescript
import { isPureSequence } from './meld-validators';
import { parseCardShorthand } from './meld-validators';

const cards = ['5H', '6H', '7H'].map(parseCardShorthand);
console.log(isPureSequence(cards, 8)); // true
```

#### `isImpureSequence(cards, wildRank): boolean`
Checks if cards form an impure sequence (at least one joker substitutes).

#### `isSet(cards, wildRank): boolean`
Checks if cards form a set (same rank, distinct suits).

---

### Meld Classification

#### `classifyMeld(cards, wildRank): MeldClassification`
Classifies a meld with player-favoured precedence: PURE_SEQUENCE > IMPURE_SEQUENCE > SET > INVALID.

```typescript
import { classifyMeld } from './classify';

const cards = ['5H', '6H', '7H'].map(parseCardShorthand);
const result = classifyMeld(cards, 8);
console.log(result.kind); // "PURE_SEQUENCE"
console.log(result.naturalCount); // 3
console.log(result.jokerCount); // 0
```

---

### Declaration Validation

#### `evaluateDeclaration(slots, wildRank): DeclarationResult`
Evaluates whether slot arrangement is a valid declaration.

```typescript
import { evaluateDeclaration, canDeclare } from './declaration';

const slots = [
  ['5H', '6H', '7H'].map(parseCardShorthand),
  ['AS', '2S', '3S'].map(parseCardShorthand),
  ['9D', '9C', '9S'].map(parseCardShorthand),
  ['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
];

const result = evaluateDeclaration(slots, 8);
console.log(result.valid); // true

console.log(canDeclare(slots, 8)); // true
```

#### `canDeclare(slots, wildRank): boolean`
Shorthand for `evaluateDeclaration(...).valid`.

---

### Deadwood and Partitioning

#### `bestPartition(cards, wildRank): Partition`
Finds optimal partition of cards into melds, minimizing deadwood.

```typescript
import { bestPartition, deadwood, handScore } from './partition';

const cards = [...]; // 13 cards
const partition = bestPartition(cards, 8);
console.log(partition.melds); // Array of valid melds
console.log(partition.deadwood); // Points not in melds

console.log(deadwood(cards, 8)); // Same as partition.deadwood
console.log(handScore(cards, 8)); // min(80, deadwood)
```

#### `deadwood(cards, wildRank): number`
Returns deadwood value for a hand.

#### `handScore(cards, wildRank): number`
Returns hand score, capped at 80.

#### `bestDiscard(cards, wildRank): { card, deadwood, partition, rest }`
Finds the best card to discard from a 14-card hand.

```typescript
import { bestDiscard } from './partition';

const cards = [...]; // 14 cards
const result = bestDiscard(cards, 8);
console.log(result.card); // Card to discard
console.log(result.deadwood); // Resulting deadwood after discard
console.log(result.rest); // Remaining 13 cards
```

---

### Round Scoring

#### `scoreRound(declarer, declarerHand, opponentHand, wildRank, declarationResult): RoundResult`
Calculates round scores based on declaration validity.

```typescript
import { scoreRound } from './scoring';

const result = scoreRound(
  'human',
  declarerHand,
  opponentHand,
  8,
  declarationResult
);

console.log(result.winner); // 'human' or 'ai'
console.log(result.humanScore); // 0 or 80 depending on outcome
console.log(result.aiScore);
```

---

### Auto-Arrange

#### `arrangeHand(cards, wildRank): ArrangedHand`
Intelligently arranges 13 or 14 cards into 4 slots [3,3,3,4].

```typescript
import { arrangeHand } from './arrange';

const cards = [...]; // 13 or 14 cards
const result = arrangeHand(cards, 8);
console.log(result.slots); // [3, 3, 3, 4] sized slots
console.log(result.drawnCard); // Present if input had 14 cards
```

---

### Outs and Proximity

#### `sequenceOuts(cardA, cardB): readonly Card[]`
Returns deck-1 copies of cards that complete a pure 3-run for a consecutive pair.

```typescript
import { sequenceOuts, countOuts, liveOuts } from './outs';

const card5H = parseCardShorthand('5H');
const card6H = parseCardShorthand('6H');
const outs = sequenceOuts(card5H, card6H);
console.log(outs.length); // 2 (4H and 7H)
```

#### `countOuts(hand, wildRank): OutsAnalysis`
Analyzes a hand for open-ended pairs, edge pairs, and triangles.

```typescript
const hand = [...];
const analysis = countOuts(hand, 8);
console.log(analysis.openEndedPairs); // Pairs with 2 outs
console.log(analysis.edgePairs); // Pairs with 1 out
console.log(analysis.triangles); // Open-ended pair + third card
```

#### `liveOuts(outs, visibleCards): { cards, copies }`
Calculates how many unseen copies of out cards remain.

```typescript
const outs = [...];
const visible = [...]; // Hand + discard + opponent picks
const live = liveOuts(outs, visible);
console.log(live.cards); // Distinct cards with unseen copies
console.log(live.copies); // Total unseen copies
```

#### `isNearSameSuit(a, b, maxDistance): boolean`
Checks if two cards are near: same suit, rank distance ≤ maxDistance.

```typescript
import { isNearSameSuit, isSameRankOtherSuit } from './proximity';

const card5H = parseCardShorthand('5H');
const card7H = parseCardShorthand('7H');
console.log(isNearSameSuit(card5H, card7H, 2)); // true
```

#### `isSameRankOtherSuit(a, b): boolean`
Checks if two cards have same rank but different suits.

---

### Utilities

#### `compareCardIds(a, b): number`
Plain comparator for sorting cards by ID.

```typescript
import { compareCardIds, sumPoints, combinations } from './utils';

const cards = [...];
const sorted = [...cards].sort(compareCardIds);
```

#### `sumPoints(cards): number`
Calculates total points of cards.

#### `combinations<T>(items, k): T[][]`
Generates all k-combinations from an array.

---

## Constants

```typescript
import { 
  SLOT_SIZES,
  DECK_COUNT,
  MIN_NATURAL_CARDS,
  INVALID_DECLARATION_PENALTY,
  MAX_HAND_SCORE,
  MAX_TURNS,
} from './constants';

console.log(SLOT_SIZES); // [3, 3, 3, 4]
console.log(DECK_COUNT); // 2
console.log(MIN_NATURAL_CARDS); // 1
console.log(INVALID_DECLARATION_PENALTY); // 80
console.log(MAX_HAND_SCORE); // 80
console.log(MAX_TURNS); // 100
```

---

## Performance

- **bestPartition** (13 cards): ~2ms average
- **bestDiscard** (14 cards): ~26ms average
- **Full game simulation**: < 100ms

All algorithms use memoization and bitmask optimization for speed.

---

## Testing

```bash
pnpm typecheck  # TypeScript strict mode
pnpm lint       # ESLint with engine restrictions
pnpm test       # 217+ tests, 90%+ coverage
```

---

## Architecture

- **Pure functions**: No mutations, no side effects
- **Deterministic**: Same seed = same game
- **No external dependencies**: React, Next.js, Math.random, Date.now forbidden in `src/engine`
- **Type-safe**: Strict TypeScript, no `any`

See [tech.md](../../.kiro/steering/tech.md) for architecture rules.
