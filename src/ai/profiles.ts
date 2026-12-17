import type { AiProfile } from './types';

/**
 * AI difficulty profiles.
 * 
 * EASY: High pick threshold, no feed/safe awareness, 15% mistake rate
 * NORMAL: Balanced, matches the design brief
 * HARD: Low pick threshold, high feed/safe awareness, no mistakes
 */
export const AI_PROFILES = {
  EASY: {
    name: 'Easy',
    pickThreshold: 15,
    feedPenalty: 0,
    safeBonus: 0,
    mistakeRate: 0.15,
  } as const satisfies AiProfile,

  NORMAL: {
    name: 'Normal',
    pickThreshold: 10,
    feedPenalty: 5,
    safeBonus: 2,
    mistakeRate: 0,
  } as const satisfies AiProfile,

  HARD: {
    name: 'Hard',
    pickThreshold: 8,
    feedPenalty: 8,
    safeBonus: 3,
    mistakeRate: 0,
  } as const satisfies AiProfile,
} as const;
