/**
 * AI-vs-AI simulation harness.
 * @module
 */

import { createInitialState } from '../engine/reducer';
import { createRng } from '../engine/rng';
import { playAiTurn } from './play-turn';
import type { AiProfile } from './types';
import type { GameState } from '../engine/types';

export interface SimulationStats {
  gamesPlayed: number;
  aiWins: number;
  humanWins: number;
  draws: number;
  avgTurns: number;
  avgPickupsFromDiscard: number;
  invalidDeclarations: number;
  errors: number;
}

export interface GameRecord {
  seed: number;
  turnCount: number;
  winner: 'ai' | 'human' | 'draw';
  aiScore: number;
  humanScore: number;
  actionsHash: string;
}

/**
 * Run one AI-vs-AI game and return the final state and action log.
 */
export function runOneGame(
  seed: number,
  aiProfile: AiProfile,
  humanProfile: AiProfile
): { state: GameState; actions: string[] } {
  let state = createInitialState(seed);
  const actions: string[] = [];
  const rng = createRng(seed + 100000); // separate RNG for AI decisions

  while (state.result === null) {
    const player = state.currentPlayer;
    const profile = player === 'ai' ? aiProfile : humanProfile;

    const prevTurn = state.turnCount;
    state = playAiTurn(state, player, profile, rng);

    // Log the action
    const tellLog = state.aiState.tellLog;
    const latestTell = tellLog[tellLog.length - 1];
    if (latestTell && latestTell.turn === prevTurn) {
      actions.push(`${latestTell.type}:${latestTell.cardId}:${latestTell.reason}`);
    }

    // Safety: break if something goes wrong
    if (state.turnCount > 200) {
      throw new Error(`Game ${seed} exceeded 200 turns`);
    }
  }

  return { state, actions };
}

/**
 * Compute a simple hash of action list for reproducibility checks.
 */
function hashActions(actions: string[]): string {
  let hash = 0;
  const str = actions.join('|');
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return hash.toString(16);
}

/**
 * Run AI-vs-AI simulation for a range of seeds.
 */
export function runAiVsAi(
  startSeed: number,
  count: number,
  aiProfile: AiProfile,
  humanProfile: AiProfile
): { stats: SimulationStats; games: GameRecord[] } {
  const games: GameRecord[] = [];
  let totalTurns = 0;
  let totalPickups = 0;
  let aiWins = 0;
  let humanWins = 0;
  let draws = 0;
  let invalidDeclarations = 0;
  let errors = 0;

  for (let i = 0; i < count; i++) {
    const seed = startSeed + i;

    try {
      const { state, actions } = runOneGame(seed, aiProfile, humanProfile);

      if (!state.result) {
        throw new Error(`Game ${seed} ended without a result`);
      }

      const { winner, humanScore, aiScore, declarationResult } = state.result;

      // Check for invalid declarations
      if (declarationResult && !declarationResult.valid) {
        invalidDeclarations++;
      }

      // Count wins/draws
      if (winner === 'ai') aiWins++;
      else if (winner === 'human') humanWins++;
      else draws++;

      totalTurns += state.turnCount;

      // Count pickups from discard pile
      const pickups =
        state.humanPickedFromDiscardHistory.length +
        state.aiPickedFromDiscardHistory.length;
      totalPickups += pickups;

      games.push({
        seed,
        turnCount: state.turnCount,
        winner: winner ?? 'draw',
        aiScore,
        humanScore,
        actionsHash: hashActions(actions),
      });
    } catch (err) {
      errors++;
      console.error(`Game ${seed} failed:`, err);
    }
  }

  const stats: SimulationStats = {
    gamesPlayed: count - errors,
    aiWins,
    humanWins,
    draws,
    avgTurns: count - errors > 0 ? totalTurns / (count - errors) : 0,
    avgPickupsFromDiscard: count - errors > 0 ? totalPickups / (count - errors) : 0,
    invalidDeclarations,
    errors,
  };

  return { stats, games };
}
