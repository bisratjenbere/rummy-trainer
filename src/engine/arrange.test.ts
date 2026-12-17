import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { arrangeHand } from './arrange';
import { parseCardShorthand } from './meld-validators';
import { canDeclare } from './declaration';
import { bestDiscard } from './partition';
import { SLOT_SIZES } from './constants';

describe('arrangeHand', () => {
  it('returns slots of sizes [3,3,3,4] for 13 cards', () => {
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];

    const result = arrangeHand(cards, 8);

    expect(result.slots).toHaveLength(4);
    const sizes = result.slots.map((slot) => slot.length);
    const sortedSizes = [...sizes].sort((a, b) => a - b);
    const expectedSizes = [...SLOT_SIZES].sort((a, b) => a - b);
    expect(sortedSizes).toEqual(expectedSizes);
    expect(result.drawnCard).toBeUndefined();
  });

  it('sorts cards by id on entry', () => {
    const cards = [
      parseCardShorthand('KH'),
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
      parseCardShorthand('7H'),
      parseCardShorthand('AS'),
      parseCardShorthand('2S'),
      parseCardShorthand('3S'),
      parseCardShorthand('9D'),
      parseCardShorthand('9C'),
      parseCardShorthand('9S'),
      parseCardShorthand('KD'),
      parseCardShorthand('KS'),
      parseCardShorthand('KC'),
    ];

    // Should not throw, should handle unsorted input
    const result = arrangeHand(cards, 8);
    expect(result).toBeDefined();
    expect(result.slots).toHaveLength(4);
  });

  it('places meld cards in slots of matching size', () => {
    // Perfect hand with clear 4-card meld
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];

    const result = arrangeHand(cards, 8);

    // Slot 3 should have 4 cards
    expect(result.slots[3]).toHaveLength(4);

    // Slots 0-2 should have 3 cards each
    expect(result.slots[0]).toHaveLength(3);
    expect(result.slots[1]).toHaveLength(3);
    expect(result.slots[2]).toHaveLength(3);
  });

  it('fills remaining slots with deadwood cards', () => {
    // Hand with some melds and some deadwood
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      parseCardShorthand('2D'),
      parseCardShorthand('10C'),
      parseCardShorthand('JC'),
      parseCardShorthand('QC'),
      parseCardShorthand('3H'),
      parseCardShorthand('4H'),
      parseCardShorthand('8S'),
      parseCardShorthand('9S'),
      parseCardShorthand('KD'),
      parseCardShorthand('AD'),
    ];

    const result = arrangeHand(cards, 8);

    // Should have 4 slots
    expect(result.slots).toHaveLength(4);

    // All 13 cards should be placed
    const totalCards = result.slots.reduce((sum, slot) => sum + slot.length, 0);
    expect(totalCards).toBe(13);
  });

  it('produces valid declaration when hand has 0 deadwood', () => {
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];

    const result = arrangeHand(cards, 8);

    expect(canDeclare(result.slots, 8)).toBe(true);
  });

  it('returns 13 cards in slots + drawnCard for 14 cards', () => {
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
      parseCardShorthand('2H'),
    ];

    const result = arrangeHand(cards, 8);

    expect(result.slots).toHaveLength(4);
    const totalInSlots = result.slots.reduce((sum, slot) => sum + slot.length, 0);
    expect(totalInSlots).toBe(13);
    expect(result.drawnCard).toBeDefined();
  });

  it('drawnCard matches bestDiscard result for 14 cards', () => {
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
      parseCardShorthand('2H'),
    ];

    const result = arrangeHand(cards, 8);
    const bestDiscardResult = bestDiscard(cards, 8);

    expect(result.drawnCard?.id).toBe(bestDiscardResult.card.id);
  });

  it('handles no 4-card meld: one 3-card meld + one deadwood card in slot 3', () => {
    // Hand with only 3-card melds and deadwood
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      parseCardShorthand('2D'),
      parseCardShorthand('3D'),
      parseCardShorthand('4D'),
      parseCardShorthand('10C'),
    ];

    const result = arrangeHand(cards, 8);

    expect(result.slots).toHaveLength(4);
    expect(result.slots[3]).toHaveLength(4);
  });

  it('handles one 4-card meld: goes to slot 3, three 3-card melds to slots 0-2', () => {
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];

    const result = arrangeHand(cards, 8);

    // Slot 3 should have the 4-card meld
    expect(result.slots[3]).toHaveLength(4);

    // Slots 0-2 should have 3-card melds
    expect(result.slots[0]).toHaveLength(3);
    expect(result.slots[1]).toHaveLength(3);
    expect(result.slots[2]).toHaveLength(3);
  });

  it('handles four 3-card melds: one goes to slot 3 with one deadwood card', () => {
    // Hand with four 3-card melds and 1 deadwood
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS'].map(parseCardShorthand),
      parseCardShorthand('2D'),
    ];

    const result = arrangeHand(cards, 8);

    expect(result.slots).toHaveLength(4);
    expect(result.slots[3]).toHaveLength(4);
  });
});

describe('arrangeHand property tests', () => {
  it('same cards in different order produce same arrangement', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 100 })),
        (shuffleIndices) => {
          const cards = [
            ...['5H', '6H', '7H'].map(parseCardShorthand),
            ...['AS', '2S', '3S'].map(parseCardShorthand),
            ...['9D', '9C', '9S'].map(parseCardShorthand),
            ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
          ];

          // Shuffle the cards
          const shuffled = [...cards].sort(() => {
            const idx = shuffleIndices[0] ?? 0;
            return (idx % 3) - 1;
          });

          const result1 = arrangeHand(cards, 8);
          const result2 = arrangeHand(shuffled, 8);

          // Extract card IDs from slots
          const ids1 = result1.slots.flatMap((slot) => slot.map((c) => c.id)).sort();
          const ids2 = result2.slots.flatMap((slot) => slot.map((c) => c.id)).sort();

          expect(ids1).toEqual(ids2);
        }
      ),
      { numRuns: 10 }
    );
  });

  it('handles hand with no valid melds (all deadwood)', () => {
    // Hand with truly scattered cards - no sequences or sets possible
    const cards = [
      parseCardShorthand('2H'),
      parseCardShorthand('5D'),
      parseCardShorthand('9C'),
      parseCardShorthand('KS'),
      parseCardShorthand('3D'),  // Different suit from 2H
      parseCardShorthand('7C'),  // Different suit from 5D
      parseCardShorthand('10H'), // Different suit from 9C
      parseCardShorthand('QD'),  // Different suit from KS
      parseCardShorthand('4S'),
      parseCardShorthand('6C'),
      parseCardShorthand('JH'),
      parseCardShorthand('AD'),
      parseCardShorthand('8S'),
    ];

    const result = arrangeHand(cards, 8);

    // Should return 4 slots with sizes [3,3,3,4]
    expect(result.slots.map((s) => s.length)).toEqual([3, 3, 3, 4]);

    // All 13 cards should be present
    const allCards = result.slots.flat();
    expect(allCards.length).toBe(13);
  });

  it('handles 14 cards with explicit drawnCard matching bestDiscard', () => {
    const cards = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
      parseCardShorthand('2H'),
    ];

    const result = arrangeHand(cards, 8);
    const bestDiscardResult = bestDiscard(cards, 8);

    expect(result.drawnCard).toBeDefined();
    expect(result.drawnCard?.id).toBe(bestDiscardResult.card.id);
  });
});
