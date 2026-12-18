// Core game state and reducer
export { createInitialState, reduce } from './reducer';

// Cards and decks
export { createDecks, applyWildRank } from './cards';

// RNG
export { createRng, shuffle } from './rng';

// Meld validation
export { isPureSequence, isImpureSequence, isSet } from './meld-validators';
export { classifyMeld } from './classify';

// Declaration
export { evaluateDeclaration, canDeclare } from './declaration';

// Deadwood and partitioning
export { deadwood, handScore, bestPartition, bestDiscard } from './partition';

// Auto-arrange
export { arrangeHand } from './arrange';

// Scoring
export { scoreRound } from './scoring';

// Pattern primitives
export { sequenceOuts, countOuts, liveOuts } from './outs';
export { isNearSameSuit, isSameRankOtherSuit } from './proximity';

// Card helpers (M1-Engine-Patch)
export { getPoints, isWild } from './card-helpers';

// Discard options (M1-Engine-Patch)
export { discardOptions, neighbourCount, isolated } from './discard-options';
export { finishingHand } from './finishing-hand';

// Constants
export {
  SLOT_SIZES,
  DECK_COUNT,
  MIN_NATURAL_CARDS,
  INVALID_DECLARATION_PENALTY,
  MAX_HAND_SCORE,
  MAX_TURNS,
} from './constants';

// Types
export type {
  Card,
  Suit,
  MeldKind,
  MeldClassification,
  DeclarationReason,
  DeclarationFailure,
  DeclarationResult,
  Partition,
  ArrangedHand,
  DiscardOption,
  Rng,
  Phase,
  Player,
  GameState,
  RoundResult,
  EngineErrorCode,
  Action,
  CardPosition,
  ActionResult,
  OutCounts,
  Triangle,
  OutsAnalysis,
  TellEventType,
  TellEvent,
} from './types';
