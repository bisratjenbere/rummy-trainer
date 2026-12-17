import { describe, it, expect } from 'vitest';
import type { AiView, AiProfile } from '../types';
import { AI_PROFILES } from '../profiles';

describe('AI Types', () => {
  describe('AiView information barrier', () => {
    it('has no field for opponent hand', () => {
      const view: AiView = {
        hand: [],
        discardPile: [],
        opponentDiscardedHistory: [],
        opponentPickedFromDiscardHistory: [],
        wildRank: 8,
        turnCount: 1,
        stockCount: 79,
      };

      const keys = Object.keys(view);
      expect(keys).not.toContain('opponentHand');
      expect(keys).not.toContain('opponentDrawnCard');
      expect(keys).not.toContain('stock');
      expect(keys).not.toContain('stockOrder');
    });

    it('has exactly the expected fields', () => {
      const view: AiView = {
        hand: [],
        discardPile: [],
        opponentDiscardedHistory: [],
        opponentPickedFromDiscardHistory: [],
        wildRank: 8,
        turnCount: 1,
        stockCount: 79,
      };

      const keys = Object.keys(view).sort();
      const expected = [
        'hand',
        'discardPile',
        'opponentDiscardedHistory',
        'opponentPickedFromDiscardHistory',
        'wildRank',
        'turnCount',
        'stockCount',
      ].sort();

      expect(keys).toEqual(expected);
    });
  });

  describe('AI Profiles', () => {
    it('EASY profile has correct values', () => {
      const easy: AiProfile = AI_PROFILES.EASY;
      
      expect(easy.name).toBe('Easy');
      expect(easy.pickThreshold).toBe(15);
      expect(easy.feedPenalty).toBe(0);
      expect(easy.safeBonus).toBe(0);
      expect(easy.mistakeRate).toBe(0.15);
    });

    it('NORMAL profile has correct values', () => {
      const normal: AiProfile = AI_PROFILES.NORMAL;
      
      expect(normal.name).toBe('Normal');
      expect(normal.pickThreshold).toBe(10);
      expect(normal.feedPenalty).toBe(5);
      expect(normal.safeBonus).toBe(2);
      expect(normal.mistakeRate).toBe(0);
    });

    it('HARD profile has correct values', () => {
      const hard: AiProfile = AI_PROFILES.HARD;
      
      expect(hard.name).toBe('Hard');
      expect(hard.pickThreshold).toBe(8);
      expect(hard.feedPenalty).toBe(8);
      expect(hard.safeBonus).toBe(3);
      expect(hard.mistakeRate).toBe(0);
    });

    it('all profiles have mistakeRate between 0 and 1', () => {
      Object.values(AI_PROFILES).forEach(profile => {
        expect(profile.mistakeRate).toBeGreaterThanOrEqual(0);
        expect(profile.mistakeRate).toBeLessThanOrEqual(1);
      });
    });

    it('profiles have increasing difficulty (lower pickThreshold)', () => {
      expect(AI_PROFILES.EASY.pickThreshold).toBeGreaterThan(AI_PROFILES.NORMAL.pickThreshold);
      expect(AI_PROFILES.NORMAL.pickThreshold).toBeGreaterThan(AI_PROFILES.HARD.pickThreshold);
    });

    it('profiles have increasing feed/safe awareness', () => {
      expect(AI_PROFILES.EASY.feedPenalty).toBe(0);
      expect(AI_PROFILES.NORMAL.feedPenalty).toBeGreaterThan(0);
      expect(AI_PROFILES.HARD.feedPenalty).toBeGreaterThan(AI_PROFILES.NORMAL.feedPenalty);

      expect(AI_PROFILES.EASY.safeBonus).toBe(0);
      expect(AI_PROFILES.NORMAL.safeBonus).toBeGreaterThan(0);
      expect(AI_PROFILES.HARD.safeBonus).toBeGreaterThan(AI_PROFILES.NORMAL.safeBonus);
    });
  });
});
