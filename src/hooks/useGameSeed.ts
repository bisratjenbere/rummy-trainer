'use client';

import { useSearchParams } from 'next/navigation';

export interface GameSeedParams {
  seed: number | null;
  wild: number | null;
  error: string | null;
}

export function useGameSeed(): GameSeedParams {
  const searchParams = useSearchParams();

  const seedParam = searchParams.get('seed');
  const wildParam = searchParams.get('wild');

  let error: string | null = null;

  // Validate seed (must be integer)
  let seed: number | null = null;
  if (seedParam) {
    const parsed = parseInt(seedParam, 10);
    if (!isNaN(parsed) && parsed.toString() === seedParam) {
      seed = parsed;
    } else {
      error = 'Invalid seed: must be an integer';
    }
  }

  // Validate wildRank (must be 1-13)
  let wild: number | null = null;
  if (wildParam) {
    const parsed = parseInt(wildParam, 10);
    if (!isNaN(parsed) && parsed >= 1 && parsed <= 13 && parsed.toString() === wildParam) {
      wild = parsed;
    } else {
      error = 'Invalid wild: must be 1-13';
    }
  }

  return { seed, wild, error };
}
