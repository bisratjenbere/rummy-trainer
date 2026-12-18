import { describe, it, expect } from 'vitest';
import { decideDraw } from '../decide-draw';
import { decideDiscard } from '../decide-discard';
import { AI_PROFILES } from '../profiles';
import { createInitialState } from '../../engine/reducer';
import { buildAiView } from '../build-view';
import { createRng } from '../../engine/rng';

describe('AI Performance', () => {
  // Generate 100 test states
  const testStates = Array.from({ length: 100 }, (_, i) => createInitialState(5000 + i));

  describe('decideDraw performance', () => {
    it(
      'EASY profile: decideDraw < 50ms per call on average',
      () => {
        const times: number[] = [];

        for (const state of testStates) {
          const view = buildAiView(state, 'ai');
          const start = performance.now();
          decideDraw(view, AI_PROFILES.EASY);
          const duration = performance.now() - start;
          times.push(duration);
        }

        const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
        console.log(`    EASY decideDraw average: ${avgTime.toFixed(2)}ms`);

        expect(avgTime).toBeLessThan(50);
      },
      { timeout: 30000 }
    );

    it(
      'NORMAL profile: decideDraw < 50ms per call on average',
      () => {
        const times: number[] = [];

        for (const state of testStates) {
          const view = buildAiView(state, 'ai');
          const start = performance.now();
          decideDraw(view, AI_PROFILES.NORMAL);
          const duration = performance.now() - start;
          times.push(duration);
        }

        const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
        console.log(`    NORMAL decideDraw average: ${avgTime.toFixed(2)}ms`);

        expect(avgTime).toBeLessThan(50);
      },
      { timeout: 30000 }
    );

    it(
      'HARD profile: decideDraw < 50ms per call on average',
      () => {
        const times: number[] = [];

        for (const state of testStates) {
          const view = buildAiView(state, 'ai');
          const start = performance.now();
          decideDraw(view, AI_PROFILES.HARD);
          const duration = performance.now() - start;
          times.push(duration);
        }

        const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
        console.log(`    HARD decideDraw average: ${avgTime.toFixed(2)}ms`);

        expect(avgTime).toBeLessThan(50);
      },
      { timeout: 30000 }
    );
  });

  describe('decideDiscard performance', () => {
    // Create DISCARD phase states for decideDiscard tests
    const discardStates = testStates.map((state) => {
      // Simulate drawing a card
      const drawnCard = state.stock[0] ?? null;
      return {
        ...state,
        phase: 'DISCARD' as const,
        currentPlayer: 'ai' as const,
        drawnCard,
      };
    });

    it(
      'EASY profile: decideDiscard < 150ms per call on average',
      () => {
        const times: number[] = [];
        const rng = createRng(6000);

        for (const state of discardStates) {
          const view = buildAiView(state, 'ai');
          const start = performance.now();
          decideDiscard(view, AI_PROFILES.EASY, rng);
          const duration = performance.now() - start;
          times.push(duration);
        }

        const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
        console.log(`    EASY decideDiscard average: ${avgTime.toFixed(2)}ms`);

        expect(avgTime).toBeLessThan(150);
      },
      { timeout: 60000 }
    );

    it(
      'NORMAL profile: decideDiscard < 150ms per call on average',
      () => {
        const times: number[] = [];
        const rng = createRng(7000);

        for (const state of discardStates) {
          const view = buildAiView(state, 'ai');
          const start = performance.now();
          decideDiscard(view, AI_PROFILES.NORMAL, rng);
          const duration = performance.now() - start;
          times.push(duration);
        }

        const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
        console.log(`    NORMAL decideDiscard average: ${avgTime.toFixed(2)}ms`);

        expect(avgTime).toBeLessThan(150);
      },
      { timeout: 60000 }
    );

    it(
      'HARD profile: decideDiscard < 150ms per call on average',
      () => {
        const times: number[] = [];
        const rng = createRng(8000);

        for (const state of discardStates) {
          const view = buildAiView(state, 'ai');
          const start = performance.now();
          decideDiscard(view, AI_PROFILES.HARD, rng);
          const duration = performance.now() - start;
          times.push(duration);
        }

        const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
        console.log(`    HARD decideDiscard average: ${avgTime.toFixed(2)}ms`);

        expect(avgTime).toBeLessThan(150);
      },
      { timeout: 60000 }
    );
  });
});
