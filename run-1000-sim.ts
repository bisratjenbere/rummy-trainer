import { runAiVsAi } from './src/ai/simulation.js';
import { AI_PROFILES } from './src/ai/profiles.js';

console.log('Running 1,000-game NORMAL vs NORMAL simulation...\n');

const startTime = Date.now();
const { stats, games } = runAiVsAi(10000, 1000, AI_PROFILES.NORMAL, AI_PROFILES.NORMAL);
const duration = ((Date.now() - startTime) / 1000).toFixed(2);

// Analyze turn distribution
const turns = games.map(g => g.turnCount).sort((a, b) => a - b);
const min = turns[0];
const p10 = turns[Math.floor(turns.length * 0.1)];
const median = turns[Math.floor(turns.length * 0.5)];
const p90 = turns[Math.floor(turns.length * 0.9)];
const max = turns[turns.length - 1];

// Games won in 4 turns or fewer
const quickWins = games.filter(g => g.turnCount <= 4).length;

// First mover vs second mover (AI moves first)
const aiWins = stats.aiWins;
const humanWins = stats.humanWins;

// Declarations
const validDeclarations = games.length - stats.draws;
const invalidDeclarations = stats.invalidDeclarations;

// Empty stock (we don't track this separately, all draws are turn-cap)
const draws = stats.draws;
const emptyStockDraws = 0; // Not tracked separately

// Reshuffles (not tracked in current implementation)
const reshuffles = 0;

// Pickup rate
const pickupRate = (stats.avgPickupsFromDiscard / stats.avgTurns * 100).toFixed(1);

console.log('=== 1,000-game Statistics ===');
console.log(`Duration: ${duration}s`);
console.log('');
console.log('Turn distribution:');
console.log(`  Min: ${min}`);
console.log(`  P10: ${p10}`);
console.log(`  Median: ${median}`);
console.log(`  P90: ${p90}`);
console.log(`  Max: ${max}`);
console.log('');
console.log(`Games won in ≤4 turns: ${quickWins}`);
console.log('');
console.log('Win distribution:');
console.log(`  First mover (AI): ${aiWins} (${(aiWins/stats.gamesPlayed*100).toFixed(1)}%)`);
console.log(`  Second mover (Human): ${humanWins} (${(humanWins/stats.gamesPlayed*100).toFixed(1)}%)`);
console.log('');
console.log('Declarations:');
console.log(`  Valid: ${validDeclarations}`);
console.log(`  Invalid: ${invalidDeclarations}`);
console.log('');
console.log(`Draws (turn-cap): ${draws}`);
console.log(`Empty-stock endings: ${emptyStockDraws}`);
console.log(`Reshuffles: ${reshuffles} (not tracked)`);
console.log('');
console.log(`Pickup rate: ${pickupRate}%`);
console.log(`Avg pickups per game: ${stats.avgPickupsFromDiscard.toFixed(2)}`);
console.log(`Avg turns per game: ${stats.avgTurns.toFixed(2)}`);
