import { runOneGame } from './src/ai/simulation.js';
import { AI_PROFILES } from './src/ai/profiles.js';
import { createInitialState } from './src/engine/reducer.js';
import { classifyMeld } from './src/engine/classify.js';

// Find shortest game
let shortestSeed = 10000;
let shortestTurns = 999;
for (let seed = 10000; seed < 10100; seed++) {
  const { state } = runOneGame(seed, AI_PROFILES.NORMAL, AI_PROFILES.NORMAL);
  if (state.turnCount < shortestTurns) {
    shortestTurns = state.turnCount;
    shortestSeed = seed;
  }
}

// Find median game (around 7 turns)
let medianSeed = 10000;
for (let seed = 10000; seed < 10100; seed++) {
  const { state } = runOneGame(seed, AI_PROFILES.NORMAL, AI_PROFILES.NORMAL);
  if (state.turnCount === 7) {
    medianSeed = seed;
    break;
  }
}

console.log(`Shortest game: seed ${shortestSeed}, ${shortestTurns} turns`);
console.log(`Median game: seed ${medianSeed}\n`);

// Helper to format card
function fmt(card: { rank: number; suit: string }): string {
  const rank = card.rank === 1 ? 'A' : card.rank === 11 ? 'J' : card.rank === 12 ? 'Q' : card.rank === 13 ? 'K' : card.rank;
  const suit = card.suit[0]?.toUpperCase() ?? '?';
  return `${rank}${suit}`;
}

// Shortest game trace
console.log('=== SHORTEST GAME ===');
const shortestState = createInitialState(shortestSeed);
console.log(`Opening AI hand: ${shortestState.aiHand.map(fmt).join(' ')}`);
console.log(`Opening human hand: ${shortestState.humanSlots.flat().map(fmt).join(' ')}`);

// Count melds in opening hands
let aiMelds = 0;
const aiHand = shortestState.aiHand;
for (let i = 0; i < aiHand.length - 2; i++) {
  for (let j = i + 1; j < aiHand.length - 1; j++) {
    for (let k = j + 1; k < aiHand.length; k++) {
      const meld = [aiHand[i]!, aiHand[j]!, aiHand[k]!];
      const { kind: type } = classifyMeld(meld, shortestState.wildRank);
      if (type !== 'INVALID') aiMelds++;
    }
  }
}

const humanHand = shortestState.humanSlots.flat();
let humanMelds = 0;
for (let i = 0; i < humanHand.length - 2; i++) {
  for (let j = i + 1; j < humanHand.length - 1; j++) {
    for (let k = j + 1; k < humanHand.length; k++) {
      const meld = [humanHand[i]!, humanHand[j]!, humanHand[k]!];
      const { kind: type } = classifyMeld(meld, shortestState.wildRank);
      if (type !== 'INVALID') humanMelds++;
    }
  }
}

console.log(`AI opening melds: ${aiMelds}`);
console.log(`Human opening melds: ${humanMelds}`);
console.log(`Wild rank: ${shortestState.wildRank}\n`);

const { actions: shortestActions } = runOneGame(shortestSeed, AI_PROFILES.NORMAL, AI_PROFILES.NORMAL);
console.log('Action trace:');
shortestActions.forEach((action, i) => {
  console.log(`${i + 1}. ${action}`);
});

console.log('\n=== MEDIAN GAME (7 turns) ===');
const { actions: medianActions } = runOneGame(medianSeed, AI_PROFILES.NORMAL, AI_PROFILES.NORMAL);
console.log('Action trace:');
medianActions.forEach((action, i) => {
  console.log(`${i + 1}. ${action}`);
});
