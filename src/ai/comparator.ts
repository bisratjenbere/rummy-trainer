import type { DiscardOption } from '../engine/types';

/**
 * Scored discard option with feed/safe analysis.
 */
export interface ScoredOption {
  readonly option: DiscardOption;
  readonly score: number;
  readonly feedRisk: number;
  readonly safe: number;
}

/**
 * Total-order comparator for scored discard options.
 * 
 * Sort order:
 * 1. score ascending (lower is better)
 * 2. option.points descending (higher is better, removes more deadwood)
 * 3. option.neighbourCount ascending (isolated cards preferred)
 * 4. option.card.id ascending (deterministic tie-breaker)
 * 
 * @param a - First scored option
 * @param b - Second scored option
 * @returns Negative if a < b, positive if a > b, zero if equal
 */
export function compareScoredOptions(a: ScoredOption, b: ScoredOption): number {
  // Identity check: same card id means same option
  if (a.option.card.id === b.option.card.id) {
    return 0;
  }

  // 1. Lower score is better
  if (a.score !== b.score) {
    return a.score - b.score;
  }

  // 2. Higher points is better (break ties in favor of removing deadwood)
  if (a.option.points !== b.option.points) {
    return b.option.points - a.option.points;
  }

  // 3. Lower neighbourCount is better (isolated cards preferred)
  if (a.option.neighbourCount !== b.option.neighbourCount) {
    return a.option.neighbourCount - b.option.neighbourCount;
  }

  // 4. Lower card id (deterministic tie-breaker)
  return a.option.card.id < b.option.card.id ? -1 : 1;
}
