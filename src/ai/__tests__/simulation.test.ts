import { describe, it, expect } from 'vitest';
import { runAiVsAi, runOneGame } from '../simulation';
import { AI_PROFILES } from '../profiles';
import goldenGames from './golden-games.json';

describe('AI-vs-AI Simulation', () => {
  describe('50-game simulation', () => {
    it(
      'runs 25 games with no invalid AI declarations',
      async () => {
        const { stats, games } = runAiVsAi(1000, 25, AI_PROFILES.NORMAL, AI_PROFILES.NORMAL);

        expect(stats.gamesPlayed).toBe(25);
        expect(stats.errors).toBe(0);
        expect(stats.invalidDeclarations).toBe(0);

        // Every game should end by declaration or turn cap
        expect(games).toHaveLength(25);
        games.forEach((game) => {
          expect(game.winner).toMatch(/^(ai|human|draw)$/);
          expect(game.turnCount).toBeGreaterThan(0);
          expect(game.turnCount).toBeLessThanOrEqual(100); // MAX_TURNS
        });
      },
      60000
    );

    it(
      'collects stats correctly',
      async () => {
        const { stats } = runAiVsAi(2000, 25, AI_PROFILES.NORMAL, AI_PROFILES.NORMAL);

        expect(stats.gamesPlayed).toBe(25);
        expect(stats.aiWins + stats.humanWins + stats.draws).toBe(25);

        expect(stats.avgTurns).toBeGreaterThan(0);
        expect(stats.avgTurns).toBeLessThanOrEqual(100);

        expect(stats.avgPickupsFromDiscard).toBeGreaterThanOrEqual(0);

        // Draw rate should be low
        const drawRate = stats.draws / stats.gamesPlayed;
        expect(drawRate).toBeLessThan(0.2); // less than 20%
      },
      60000
    );
  });

  describe('Golden games (seeds 1000-1009)', () => {
    it('reproduces golden games exactly', () => {
      for (const golden of goldenGames) {
        const { seed, turnCount, winner, aiScore, humanScore, actionsHash } = golden;

        const { state, actions } = runOneGame(seed, AI_PROFILES.NORMAL, AI_PROFILES.NORMAL);

        expect(state.turnCount).toBe(turnCount);
        expect(state.result?.winner).toBe(winner);
        expect(state.result?.aiScore).toBe(aiScore);
        expect(state.result?.humanScore).toBe(humanScore);

        // Hash actions
        let hash = 0;
        const str = actions.join('|');
        for (let i = 0; i < str.length; i++) {
          const char = str.charCodeAt(i);
          hash = (hash << 5) - hash + char;
          hash = hash & hash;
        }
        const computedHash = hash.toString(16);

        expect(computedHash).toBe(actionsHash);
      }
    });
  });

  describe('Profile variations', () => {
    it(
      'EASY vs EASY runs 10 games with no errors',
      async () => {
        const { stats } = runAiVsAi(3000, 10, AI_PROFILES.EASY, AI_PROFILES.EASY);

        expect(stats.gamesPlayed).toBe(10);
        expect(stats.errors).toBe(0);
        expect(stats.invalidDeclarations).toBe(0);
      },
      30000
    );

    it(
      'HARD vs HARD runs 10 games with no errors',
      async () => {
        const { stats } = runAiVsAi(4000, 10, AI_PROFILES.HARD, AI_PROFILES.HARD);

        expect(stats.gamesPlayed).toBe(10);
        expect(stats.errors).toBe(0);
        expect(stats.invalidDeclarations).toBe(0);
      },
      30000
    );

    it(
      'EASY vs HARD runs 10 games with no errors',
      async () => {
        const { stats } = runAiVsAi(5000, 10, AI_PROFILES.EASY, AI_PROFILES.HARD);

        expect(stats.gamesPlayed).toBe(10);
        expect(stats.errors).toBe(0);
        expect(stats.invalidDeclarations).toBe(0);
      },
      30000
    );
  });

  describe('Determinism', () => {
    it('same seed produces identical game', () => {
      const seed = 9999;

      const result1 = runOneGame(seed, AI_PROFILES.NORMAL, AI_PROFILES.NORMAL);
      const result2 = runOneGame(seed, AI_PROFILES.NORMAL, AI_PROFILES.NORMAL);

      expect(result1.state.turnCount).toBe(result2.state.turnCount);
      expect(result1.state.result).toEqual(result2.state.result);
      expect(result1.actions).toEqual(result2.actions);
    });
  });
});
