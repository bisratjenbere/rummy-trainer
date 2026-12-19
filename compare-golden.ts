import { runOneGame } from './src/ai/simulation.js';
import { AI_PROFILES } from './src/ai/profiles.js';
import goldenGames from './src/ai/__tests__/golden-games.json' assert { type: 'json' };

console.log('Seed | Old/New | Turns | Winner | AI Score | Human Score | Hash');
console.log('-----|---------|-------|--------|----------|-------------|------');

for (const golden of goldenGames) {
  const { seed, turnCount: oldTurns, winner: oldWinner, aiScore: oldAi, humanScore: oldHuman, actionsHash: oldHash } = golden;
  
  // Run current
  const { state, actions } = runOneGame(seed, AI_PROFILES.NORMAL, AI_PROFILES.NORMAL);
  
  // Hash current
  let hash = 0;
  const str = actions.join('|');
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  const newHash = hash.toString(16);
  
  const newTurns = state.turnCount;
  const newWinner = state.result?.winner ?? 'draw';
  const newAi = state.result?.aiScore ?? 0;
  const newHuman = state.result?.humanScore ?? 0;
  
  console.log(`${seed} | Old     | ${oldTurns}     | ${oldWinner.padEnd(5)} | ${oldAi}        | ${oldHuman}           | ${oldHash}`);
  console.log(`     | New     | ${newTurns}     | ${newWinner.padEnd(5)} | ${newAi}        | ${newHuman}           | ${newHash}`);
  
  if (oldHash !== newHash) {
    console.log(`     | CHANGED |       |        |          |             |`);
  }
  console.log('-----|---------|-------|--------|----------|-------------|------');
}
