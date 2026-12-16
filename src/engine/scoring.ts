import type { Card, DeclarationResult, RoundResult, Player } from './types';
import { handScore } from './partition';
import { INVALID_DECLARATION_PENALTY } from './constants';

/**
 * Scores a round based on the declaration result.
 * 
 * Valid declaration:
 * - Declarer scores 0
 * - Opponent scores handScore(opponent's hand), capped at 80
 * - Winner is the declarer
 * 
 * Invalid declaration:
 * - Declarer scores 80 (INVALID_DECLARATION_PENALTY)
 * - Opponent scores 0
 * - Winner is the opponent
 * 
 * @param declarer - Which player declared (human or AI)
 * @param declarerHand - The declarer's 13 cards
 * @param opponentHand - The opponent's 13 cards
 * @param wildRank - Current wild rank (1-13)
 * @param declarationResult - Result from evaluateDeclaration
 * @returns RoundResult with scores, winner, and declaration details
 */
export function scoreRound(
  declarer: Player,
  declarerHand: readonly Card[],
  opponentHand: readonly Card[],
  wildRank: number,
  declarationResult: DeclarationResult
): RoundResult {
  let declarerScore: number;
  let opponentScore: number;
  let winner: Player;
  
  if (declarationResult.valid) {
    // Valid declaration: declarer wins
    declarerScore = 0;
    opponentScore = handScore(opponentHand, wildRank);
    winner = declarer;
  } else {
    // Invalid declaration: opponent wins
    declarerScore = INVALID_DECLARATION_PENALTY;
    opponentScore = 0;
    winner = declarer === 'human' ? 'ai' : 'human';
  }
  
  // Map scores to human/AI based on who was the declarer
  const humanScore = declarer === 'human' ? declarerScore : opponentScore;
  const aiScore = declarer === 'ai' ? declarerScore : opponentScore;
  
  return {
    declarer,
    winner,
    humanScore,
    aiScore,
    declarationResult,
  };
}
