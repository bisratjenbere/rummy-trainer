import type { Card, DeclarationResult, DeclarationFailure } from './types';
import { classifyMeld } from './classify';
import { SLOT_SIZES } from './constants';

/**
 * Evaluates whether a hand arrangement is a valid declaration.
 * 
 * Rules:
 * 1. Slot sizes must be exactly [3, 3, 3, 4]
 * 2. Every slot must be a valid meld (sequence or set)
 * 3. At least one slot must be a pure sequence
 * 4. At least two slots must be sequences (pure or impure)
 * 
 * If sizes are wrong, returns only WRONG_SLOT_SIZES.
 * Otherwise returns all applicable failure reasons.
 * 
 * @param slots - Array of 4 card groups representing the arranged hand
 * @param wildRank - Current wild rank (1-13)
 * @returns DeclarationResult with valid flag and failure reasons
 */
export function evaluateDeclaration(
  slots: readonly (readonly Card[])[],
  wildRank: number
): DeclarationResult {
  const reasons: DeclarationFailure[] = [];
  
  // Check slot sizes first
  if (!checkSlotSizes(slots)) {
    return {
      valid: false,
      reasons: [{ reason: 'WRONG_SLOT_SIZES' }],
    };
  }
  
  // Classify all slots
  const classifications = slots.map((slot, index) => ({
    index,
    classification: classifyMeld(slot, wildRank),
  }));
  
  // Check for invalid melds
  for (const { index, classification } of classifications) {
    if (classification.kind === 'INVALID') {
      reasons.push({
        reason: 'INVALID_MELD',
        slotIndex: index,
      });
    }
  }
  
  // Check for at least one pure sequence
  const hasPureSequence = classifications.some(
    ({ classification }) => classification.kind === 'PURE_SEQUENCE'
  );
  if (!hasPureSequence) {
    reasons.push({ reason: 'NO_PURE_SEQUENCE' });
  }
  
  // Count sequences (pure + impure)
  const sequenceCount = classifications.filter(
    ({ classification }) => 
      classification.kind === 'PURE_SEQUENCE' || 
      classification.kind === 'IMPURE_SEQUENCE'
  ).length;
  
  if (sequenceCount < 2) {
    reasons.push({ reason: 'NEED_SECOND_SEQUENCE' });
  }
  
  // Return result
  if (reasons.length === 0) {
    return { valid: true };
  } else {
    return {
      valid: false,
      reasons,
    };
  }
}

/**
 * Checks if the hand can be declared (shorthand for evaluateDeclaration().valid).
 * 
 * @param slots - Array of 4 card groups representing the arranged hand
 * @param wildRank - Current wild rank (1-13)
 * @returns true if the declaration is valid
 */
export function canDeclare(
  slots: readonly (readonly Card[])[],
  wildRank: number
): boolean {
  return evaluateDeclaration(slots, wildRank).valid;
}

/**
 * Checks if slot sizes match [3, 3, 3, 4] exactly (in order, or in any valid permutation).
 * Since there are multiple valid orderings (e.g., [3,3,3,4], [3,3,4,3], etc.),
 * we just check if the multiset of sizes matches.
 */
function checkSlotSizes(slots: readonly (readonly Card[])[]): boolean {
  if (slots.length !== SLOT_SIZES.length) {
    return false;
  }
  
  const sizes = slots.map((slot) => slot.length);
  
  // Count occurrences of each size
  const sizeCounts = new Map<number, number>();
  for (const size of sizes) {
    sizeCounts.set(size, (sizeCounts.get(size) ?? 0) + 1);
  }
  
  const expectedCounts = new Map<number, number>();
  for (const size of SLOT_SIZES) {
    expectedCounts.set(size, (expectedCounts.get(size) ?? 0) + 1);
  }
  
  // Check if counts match
  if (sizeCounts.size !== expectedCounts.size) {
    return false;
  }
  
  for (const [size, count] of expectedCounts) {
    if (sizeCounts.get(size) !== count) {
      return false;
    }
  }
  
  return true;
}
