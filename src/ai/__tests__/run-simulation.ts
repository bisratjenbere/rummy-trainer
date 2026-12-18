/**
 * Run 1000-game AI-vs-AI simulation and print stats.
 * Usage: pnpm test:sim
 */

import { runAiVsAi } from '../simulation';
import { AI_PROFILES } from '../profiles';

console.log('Running 1000-game AI-vs-AI simulation (NORMAL vs NORMAL)...\n');

const startTime = Date.now();
const { stats,  } = runAiVsAi(10000, 1000, AI_PROFILES.NORMAL, AI_PROFILES.NORMAL);
const duration = ((Date.now() - startTime) / 1000).toFixed(2);

console.log('=== Simulation Results ===');
console.log(`Games played: ${stats.gamesPlayed}`);
console.log(`Errors: ${stats.errors}`);
console.log(`Invalid AI declarations: ${stats.invalidDeclarations}`);
console.log();
console.log(`AI wins: ${stats.aiWins} (${((stats.aiWins / stats.gamesPlayed) * 100).toFixed(1)}%)`);
console.log(`Human wins: ${stats.humanWins} (${((stats.humanWins / stats.gamesPlayed) * 100).toFixed(1)}%)`);
console.log(`Draws (turn cap): ${stats.draws} (${((stats.draws / stats.gamesPlayed) * 100).toFixed(1)}%)`);
console.log();
console.log(`Average game length: ${stats.avgTurns.toFixed(1)} turns`);
console.log(`Average pickups from discard: ${stats.avgPickupsFromDiscard.toFixed(1)}`);
console.log();
console.log(`Duration: ${duration}s`);

// Assert tripwire: draw rate < 20%
const drawRate = stats.draws / stats.gamesPlayed;
if (drawRate >= 0.2) {
  console.error(`\n❌ TRIPWIRE: Draw rate ${(drawRate * 100).toFixed(1)}% exceeds 20% threshold`);
  process.exit(1);
}

// Assert no invalid declarations
if (stats.invalidDeclarations > 0) {
  console.error(`\n❌ FAIL: ${stats.invalidDeclarations} invalid AI declarations detected`);
  process.exit(1);
}

// Assert no errors
if (stats.errors > 0) {
  console.error(`\n❌ FAIL: ${stats.errors} errors during simulation`);
  process.exit(1);
}

console.log('\n✅ All checks passed');
