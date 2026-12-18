import { describe, it, expect } from 'vitest';
import { playAiTurn } from '../play-turn';
import { AI_PROFILES } from '../profiles';
import { createInitialState } from '../../engine/reducer';
import { createRng } from '../../engine/rng';
import type { GameState } from '../../engine/types';

describe('playAiTurn', () => {
  describe('Integration tests', () => {
    it('plays a complete turn and updates game state', () => {
      const seed = 42;
      const state = createInitialState(seed);
      const rng = createRng(seed + 1000);

      // Play whoever's turn it currently is
      const newState = playAiTurn(state, state.currentPlayer, AI_PROFILES.NORMAL, rng);
      // Should have at least one tell event (PICK or DISCARD)
      expect(newState.aiState.tellLog.length).toBeGreaterThan(0);

      // Phase should be DRAW (ready for next turn)
      expect(newState.phase).toBe('DRAW');

      // Turn count may or may not increase (depends on current player)
      expect(newState.turnCount).toBeGreaterThanOrEqual(state.turnCount);

      // Current player should have switched
      expect(newState.currentPlayer).not.toBe(state.currentPlayer);
    });

    it('appends tell events for each turn', () => {
      let state = createInitialState(100);

      for (let i = 0; i < 5 && state.result === null; i++) {
        const rng = createRng(100 + i * 100);
        const prevLogLength = state.aiState.tellLog.length;
        state = playAiTurn(state, state.currentPlayer, AI_PROFILES.NORMAL, rng);

        // Each turn should add at least one event
        expect(state.aiState.tellLog.length).toBeGreaterThan(prevLogLength);
      }
    });

    it('appends PICK tell event when drawing from discard pile', () => {
      let state = createInitialState(50);
      let foundPickEvent = false;
      const maxAttempts = 20;

      for (let i = 0; i < maxAttempts && !foundPickEvent && state.result === null; i++) {
        const rng = createRng(50 + i * 500);
        const prevLogLength = state.aiState.tellLog.length;
        state = playAiTurn(state, state.currentPlayer, AI_PROFILES.HARD, rng);

        const newEvents = state.aiState.tellLog.slice(prevLogLength);
        foundPickEvent = newEvents.some((e) => e.type === 'PICK');
      }

      if (foundPickEvent) {
        const pickEvent = state.aiState.tellLog.find((e) => e.type === 'PICK');
        expect(pickEvent).toBeDefined();
        expect(pickEvent?.cardId).toBeDefined();
        expect(['WINS_NOW', 'COMPLETES_PURE', 'DEADWOOD_REDUCTION']).toContain(
          pickEvent?.reason
        );
        expect(pickEvent?.reasonVisible).toBe(false);
      }
    });

    it('handles declaration when possible', () => {
      // Run multiple games to find one that declares
      let foundDeclaration = false;

      for (let seed = 1000; seed < 1050 && !foundDeclaration; seed++) {
        let state = createInitialState(seed);

        for (let turn = 0; turn < 50 && state.result === null; turn++) {
          const rng = createRng(seed * 100 + turn);
          state = playAiTurn(state, state.currentPlayer, AI_PROFILES.NORMAL, rng);

          if (state.result !== null) {
            const declareEvent = state.aiState.tellLog.find(
              (e) => e.type === 'DECLARE'
            );
            if (declareEvent) {
              foundDeclaration = true;
              expect(declareEvent.reason).toBe('DECLARE');
              expect(declareEvent.reasonVisible).toBe(false);
              break;
            }
          }
        }
      }
    });
  });

  describe('Error cases', () => {
    it('throws error when game is already over', () => {
      const state = createInitialState(5000);

      const gameOverState: GameState = {
        ...state,
        result: {
          declarer: 'ai',
          winner: 'ai',
          humanScore: 50,
          aiScore: 0,
          declarationResult: null,
        },
      };

      const rng = createRng(6000);

      expect(() => {
        playAiTurn(gameOverState, state.currentPlayer, AI_PROFILES.NORMAL, rng);
      }).toThrow('Cannot play AI turn: game is already over');
    });
  });

  describe('Tell events', () => {
    it('sets turn number before actions are applied', () => {
      const seed = 7000;
      const state = createInitialState(seed);
      const initialTurnCount = state.turnCount;

      const rng = createRng(seed + 100);
      const newState = playAiTurn(state, state.currentPlayer, AI_PROFILES.NORMAL, rng);

      const events = newState.aiState.tellLog;
      expect(events.length).toBeGreaterThan(0);

      for (const event of events) {
        expect(event.turn).toBe(initialTurnCount);
      }
    });

    it('sets reasonVisible to false for all events', () => {
      const seed = 8000;
      const state = createInitialState(seed);

      const rng = createRng(seed + 100);
      const newState = playAiTurn(state, state.currentPlayer, AI_PROFILES.NORMAL, rng);

      const events = newState.aiState.tellLog;
      expect(events.length).toBeGreaterThan(0);

      for (const event of events) {
        expect(event.reasonVisible).toBe(false);
      }
    });
  });

  describe('Multiple turns', () => {
    it('plays multiple consecutive turns without errors', () => {
      let state = createInitialState(9000);
      const maxTurns = 10;

      for (let i = 0; i < maxTurns && state.result === null; i++) {
        const rng = createRng(9000 + i + 100);
        const side = state.currentPlayer;
        state = playAiTurn(state, side, AI_PROFILES.NORMAL, rng);

        if (side === 'ai') {
          expect(state.aiHand.length).toBe(13);
        } else {
          expect(state.humanSlots.flat().length).toBe(13);
        }
        expect(state.phase).toBe('DRAW');
      }

      expect(state.aiState.tellLog.length).toBeGreaterThanOrEqual(maxTurns);
    });
  });
});
