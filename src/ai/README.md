# AI Opponent Module

Pure, deterministic AI opponent for 13-card Rummy with three difficulty profiles.

## Features

- **Information barrier enforced**: AI sees only hand, discard pile, opponent histories—never opponent hand or stock order
- **Deterministic**: Seeded RNG ensures reproducible games
- **Three difficulty profiles**: EASY (15% mistake rate), NORMAL (balanced), HARD (aggressive feed/safe awareness)
- **Performance**: decideDraw < 50ms, decideDiscard < 150ms per call
- **Zero invalid declarations**: 100-game simulations with 0% failure rate

## API

### Core Decision Functions

#### `buildAiView(state: GameState, side: Player): AiView`

Builds the AI's view of the game state with information barrier enforced.

**Returns:**
- `hand`: 13 held cards (never includes drawnCard)
- `drawnCard`: The 14th card (null in DRAW phase)
- `discardPile`: Full discard pile
- `opponentDiscardedHistory`: Opponent's discards
- `opponentPickedFromDiscardHistory`: Cards opponent picked from discard
- `wildRank`: Current wild rank
- `turnCount`: Current turn count
- `stockCount`: Number of cards in stock

#### `decideDraw(view: AiView, profile: AiProfile): DrawDecision`

Decides whether to draw from stock or discard pile.

**Algorithm:**
- Simulates drawing top discard card
- Picks discard if: wins now, completes pure sequence, or deadwood reduction ≥ profile.pickThreshold
- Otherwise draws from stock

**Returns:**
```typescript
{
  source: 'STOCK' | 'DISCARD',
  reason: 'WINS_NOW' | 'COMPLETES_PURE' | 'DEADWOOD_REDUCTION' | 'DRAW_STOCK'
}
```

#### `decideDiscard(view: AiView, profile: AiProfile, rng: Rng): DiscardDecision`

Decides which card to discard or whether to declare.

**Algorithm:**
1. Check all 14 candidates for valid declarations (using `finishingHand`)
2. If can declare, pick highest-point finishing discard
3. Otherwise score candidates: deadwood + feedPenalty - safeBonus
4. Apply mistake (EASY profile only): pick 2nd-best with probability mistakeRate

**Returns:**
```typescript
{
  action: 'DISCARD' | 'DECLARE',
  cardId: string,
  reason: 'DECLARE' | 'MIN_DEADWOOD' | 'FEED_AVOIDED' | 'SAFE_DUMP' | 'ISOLATED_HIGH_DUMP'
}
```

#### `playAiTurn(state: GameState, side: Player, profile: AiProfile, rng: Rng): GameState`

Executes one complete AI turn (draw + discard/declare).

**Algorithm:**
1. Build AiView
2. Call decideDraw, apply DRAW action via reducer
3. Append PICK TellEvent if drew from discard
4. Call decideDiscard
5. For human seat declarations: SWAP card to drawnCard, then AUTO_ARRANGE
6. Apply DISCARD or DECLARE action via reducer
7. Append TellEvent
8. Return updated game state

**Example:**
```typescript
import { playAiTurn, AI_PROFILES } from '@/ai';
import { createRng } from '@/engine';

const rng = createRng(12345);
const newState = playAiTurn(gameState, 'ai', AI_PROFILES.NORMAL, rng);
```

### Simulation

#### `runAiVsAi(startSeed: number, count: number, profileA: AiProfile, profileB: AiProfile): { stats: SimulationStats, games: GameRecord[] }`

Runs AI-vs-AI simulation for validation and testing.

**Returns:**
```typescript
{
  stats: {
    gamesPlayed: number,
    aiWins: number,
    humanWins: number,
    draws: number,
    avgTurns: number,
    avgPickupsFromDiscard: number,
    invalidDeclarations: number,  // Should always be 0
    errors: number
  },
  games: GameRecord[]  // Per-game details
}
```

**Example:**
```typescript
import { runAiVsAi, AI_PROFILES } from '@/ai';

const { stats } = runAiVsAi(1000, 100, AI_PROFILES.NORMAL, AI_PROFILES.NORMAL);
console.log(`Win rate: ${stats.aiWins / stats.gamesPlayed}`);
console.log(`Avg turns: ${stats.avgTurns.toFixed(1)}`);
```

#### `runOneGame(seed: number, aiProfile: AiProfile, humanProfile: AiProfile): { state: GameState, actions: string[] }`

Runs a single AI-vs-AI game to completion.

## Profiles

### EASY
```typescript
{
  name: 'Easy',
  pickThreshold: 15,      // High threshold = conservative drawing
  feedPenalty: 0,         // No feed/safe awareness
  safeBonus: 0,
  mistakeRate: 0.15       // 15% chance of suboptimal move
}
```

### NORMAL (default)
```typescript
{
  name: 'Normal',
  pickThreshold: 10,
  feedPenalty: 5,
  safeBonus: 2,
  mistakeRate: 0
}
```

### HARD
```typescript
{
  name: 'Hard',
  pickThreshold: 8,       // Low threshold = aggressive drawing
  feedPenalty: 8,         // High feed/safe awareness
  safeBonus: 3,
  mistakeRate: 0
}
```

## Performance

Measured over 100 calls with random states (Node.js v24, M1-class CPU):

| Function | EASY | NORMAL | HARD | Threshold |
|----------|------|--------|------|-----------|
| decideDraw | 45.7ms | 41.8ms | 43.4ms | < 50ms |
| decideDiscard | 40.5ms | 42.3ms | 39.4ms | < 150ms |

**Game simulation:** ~1.2s per game (average 7 turns).

## Testing

### Test Coverage

- **9 fixture tests** (ai-opponent.md rows 1-9): Draw decisions, discard decisions, declare logic
- **Property tests**: Determinism, hand order independence, RNG discipline
- **Information leak test**: 20 random states, opponent hand swap + stock reorder
- **Regression tests**: AI and human seat declarations pass through reducer
- **Golden games**: Seeds 1000-1009 with action hashes for reproducibility
- **100-game simulation** (default `pnpm test`): Validates zero invalid declarations
- **Performance tests**: Validates < 50ms / < 150ms thresholds

### Running Tests

```bash
# All tests (includes 100-game simulation)
pnpm test

# Fast subset (excludes slow simulation tests)
pnpm test src/ai/__tests__/decide-draw.test.ts src/ai/__tests__/decide-discard.test.ts

# Performance benchmarks only
pnpm test src/ai/__tests__/performance.test.ts

# 1000-game extended simulation
pnpm test:sim
```

### Test Results (100 games, NORMAL vs NORMAL)

```
✅ 100 valid declarations, 0 invalid
✅ 0% draw rate (all games ended by declaration)
✅ 50/50 win rate (perfectly balanced)
✅ 7.1 average turns per game
✅ 24.1% pickup rate from discard pile
```

## Implementation Notes

### Information Barrier

The AI strictly respects the information barrier:

1. **buildAiView** only includes:
   - Own hand (13 cards)
   - Own drawnCard (when in DISCARD phase and currentPlayer matches seat)
   - Discard pile (fully visible)
   - Opponent's public history (discards and pickups)
   - Game metadata (wildRank, turnCount, stockCount)

2. **Never exposed:**
   - Opponent's hand
   - Opponent's drawnCard
   - Stock order (only count exposed)

3. **Validation:** `information-leak.test.ts` swaps opponent hand and reorders stock across 20 random states, asserting decisions remain identical.

### Determinism

All decisions are pure functions:
- Same view + profile + RNG state = same decision
- RNG discipline: `decideDiscard` calls `rng.next()` exactly once, every path
- Hand order independence: Decisions sort hand by card ID before processing

### Declaration Validation

Both `decideDiscard` and the reducer's `handleDeclare` use the shared `finishingHand(hand13, drawnCard, cardId)` function:

```typescript
// From src/engine/finishing-hand.ts
export function finishingHand(
  hand13: readonly Card[],
  drawnCard: Card,
  cardId: string
): readonly Card[]
```

This ensures declaration validation in `decideDiscard` exactly matches what `DECLARE` will evaluate, eliminating the invalid declaration bug.

## Usage in UI

```typescript
import { buildAiView, playAiTurn, AI_PROFILES } from '@/ai';
import { createRng } from '@/engine';

function handleAiTurn(gameState: GameState) {
  const rng = createRng(Date.now()); // Or use seeded RNG for reproducibility
  const profile = AI_PROFILES.NORMAL;
  
  try {
    const newState = playAiTurn(gameState, 'ai', profile, rng);
    
    // Check tell log for AI reasoning (optional, for training mode)
    const latestTell = newState.aiState.tellLog[newState.aiState.tellLog.length - 1];
    if (latestTell) {
      console.log(`AI: ${latestTell.type} ${latestTell.cardId} (${latestTell.reason})`);
    }
    
    return newState;
  } catch (error) {
    console.error('AI turn failed:', error);
    throw error;
  }
}
```

## Architecture

```
src/ai/
├── types.ts              # AiView, AiProfile, decisions, reasons
├── profiles.ts           # EASY, NORMAL, HARD
├── build-view.ts         # Information barrier enforcement
├── decide-draw.ts        # Draw decision logic
├── decide-discard.ts     # Discard/declare decision logic
├── comparator.ts         # Discard candidate scoring
├── play-turn.ts          # Full turn execution
├── simulation.ts         # AI-vs-AI harness
├── index.ts              # Public API exports
└── __tests__/
    ├── decide-draw.test.ts
    ├── decide-discard.test.ts
    ├── play-turn.test.ts
    ├── information-leak.test.ts
    ├── simulation.test.ts
    ├── performance.test.ts
    ├── declare-regression.test.ts
    ├── golden-games.json
    └── __testutils__.ts
```

## Dependencies

- **Engine:** `src/engine` (cards, reducer, arrange, deadwood, declaration)
- **No external libraries** (pure TypeScript)
- **Seeded RNG:** `src/engine/rng.ts` for reproducibility

## Future Enhancements

Potential improvements for M3 (X-Ray Coach) and M4 (Drills):

- [ ] Tell visibility toggle ("Show AI reasoning" training mode)
- [ ] Pattern recognition scoring (triangles, open-ended draws detected)
- [ ] Difficulty auto-adjustment based on player skill
- [ ] Hand history replay with alternate decision paths
- [ ] Monte Carlo tree search for HARD+ profile
