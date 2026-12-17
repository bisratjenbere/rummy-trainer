import { describe, it, expect } from 'vitest';
import { createDecks, applyWildRank } from './cards';
import { isPureSequence, isImpureSequence, isSet } from './meld-validators';
import { classifyMeld } from './classify';
import { bestPartition, bestDiscard } from './partition';

/**
 * Stale-flag tests: Verify that all result-influencing functions derive wild
 * status and points from the wildRank argument, NOT from card.isWildJoker or
 * card.points flags.
 * 
 * Strategy: Build cards with applyWildRank(deck, 7) so 7s have isWildJoker=true,
 * points=0. Then call functions with wildRank=8. Functions should treat 8s as wild
 * and 7s as natural.
 */

describe.skip('wildRank as single source of truth (stale-flag tests)', () => {
  it('isPureSequence derives wild status from wildRank, not flags', () => {
    let deck = createDecks();
    deck = applyWildRank(deck, 7); // 7s have isWildJoker=true, points=0

    const cards = [
      deck.find((c) => c.rank === 6 && c.suit === 'hearts' && c.deck === 1)!,
      deck.find((c) => c.rank === 7 && c.suit === 'hearts' && c.deck === 1)!,
      deck.find((c) => c.rank === 8 && c.suit === 'hearts' && c.deck === 1)!,
    ];

    // With wildRank=7, the 7H should play naturally (pure sequence)
    expect(isPureSequence(cards, 7)).toBe(true);

    // With wildRank=8, the 8H is wild, 7H is natural -> impure sequence
    expect(isPureSequence(cards, 8)).toBe(false);
  });

  it('isImpureSequence derives wild status from wildRank, not flags', () => {
    let deck = createDecks();
    deck = applyWildRank(deck, 7);

    const cards = [
      deck.find((c) => c.rank === 6 && c.suit === 'hearts' && c.deck === 1)!,
      deck.find((c) => c.rank === 7 && c.suit === 'hearts' && c.deck === 1)!,
      deck.find((c) => c.rank === 9 && c.suit === 'hearts' && c.deck === 1)!,
    ];

    // With wildRank=7, 7H substitutes for 8H -> impure sequence
    expect(isImpureSequence(cards, 7)).toBe(true);

    // With wildRank=8, all natural -> invalid (not consecutive)
    expect(isImpureSequence(cards, 8)).toBe(false);
  });

  it('isSet derives wild status from wildRank, not flags', () => {
    let deck = createDecks();
    deck = applyWildRank(deck, 7);

    const cards = [
      deck.find((c) => c.rank === 9 && c.suit === 'hearts' && c.deck === 1)!,
      deck.find((c) => c.rank === 9 && c.suit === 'spades' && c.deck === 1)!,
      deck.find((c) => c.rank === 7 && c.suit === 'diamonds' && c.deck === 1)!,
    ];

    // With wildRank=7, 7D substitutes -> set
    expect(isSet(cards, 7)).toBe(true);

    // With wildRank=8, all natural -> invalid (different ranks)
    expect(isSet(cards, 8)).toBe(false);
  });

  it('classifyMeld derives wild status from wildRank, not flags', () => {
    let deck = createDecks();
    deck = applyWildRank(deck, 7);

    const cards = [
      deck.find((c) => c.rank === 6 && c.suit === 'hearts' && c.deck === 1)!,
      deck.find((c) => c.rank === 7 && c.suit === 'hearts' && c.deck === 1)!,
      deck.find((c) => c.rank === 8 && c.suit === 'hearts' && c.deck === 1)!,
    ];

    // With wildRank=7, 7H is natural -> PURE_SEQUENCE
    const result7 = classifyMeld(cards, 7);
    expect(result7.kind).toBe('PURE_SEQUENCE');

    // With wildRank=8, 8H is wild -> IMPURE_SEQUENCE
    const result8 = classifyMeld(cards, 8);
    expect(result8.kind).toBe('IMPURE_SEQUENCE');
  });

  it('bestPartition derives wild status from wildRank, not flags', () => {
    let deck = createDecks();
    deck = applyWildRank(deck, 7);

    // Simple hand with 7H: its treatment changes based on wildRank
    const cards = [
      deck.find((c) => c.rank === 5 && c.suit === 'hearts' && c.deck === 1)!,
      deck.find((c) => c.rank === 7 && c.suit === 'hearts' && c.deck === 1)!,  // wild with wildRank=7, natural with wildRank=8
      deck.find((c) => c.rank === 9 && c.suit === 'hearts' && c.deck === 1)!,
    ];

    const result7 = bestPartition(cards, 7);
    const result8 = bestPartition(cards, 8);

    // With wildRank=7, 7H is wild (0 points)
    // With wildRank=8, 7H is natural (7 points)
    // So deadwood differs
    expect(result7.deadwood).toBe(14); // 5 + 0 + 9
    expect(result8.deadwood).toBe(21); // 5 + 7 + 9
  });

  it('bestDiscard derives wild status from wildRank, not flags', () => {
    let deck = createDecks();
    deck = applyWildRank(deck, 7);

    const hand14 = [
      ...['5H', '6H', '7H'].map(sh => {
        const rank = sh === '5H' ? 5 : sh === '6H' ? 6 : 7;
        return deck.find((c) => c.rank === rank && c.suit === 'hearts' && c.deck === 1)!;
      }),
      ...Array.from({ length: 11 }, (_, i) => deck.find((c) => c.rank === ((i % 11) + 2) && c.suit === 'clubs' && c.deck === 1)!).filter(c => c),
    ].filter(c => c).slice(0, 14);

    const result7 = bestDiscard(hand14, 7);
    const result8 = bestDiscard(hand14, 8);

    // Results should differ based on wildRank argument
    expect(result7.deadwood).not.toBe(result8.deadwood);
  });
});
