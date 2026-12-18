// AI Opponent Module
// Public API for AI decision-making and gameplay

// Types
export type {
  AiView,
  AiProfile,
  DrawDecision,
  DiscardDecision,
  DrawReason,
  DiscardReason,
} from './types';

// Profiles
export { AI_PROFILES } from './profiles';

// Core decision functions
export { buildAiView } from './build-view';
export { decideDraw } from './decide-draw';
export { decideDiscard } from './decide-discard';

// Integration
export { playAiTurn } from './play-turn';

// Simulation
export { runAiVsAi, runOneGame } from './simulation';
export type { SimulationStats, GameRecord } from './simulation';

// Utilities
export { compareScoredOptions } from './comparator';
export type { ScoredOption } from './comparator';
