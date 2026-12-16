import { describe, it, expect } from 'vitest';
import { evaluateDeclaration, canDeclare } from './declaration';
import { parseCardShorthand } from './meld-validators';
import declarationsFixtures from './__fixtures__/declarations.json';

describe('evaluateDeclaration', () => {
  it('validates all declaration fixtures correctly', () => {
    for (const fixture of declarationsFixtures) {
      const slots = fixture.slots.map((slot) => 
        slot.map(parseCardShorthand)
      );
      
      const result = evaluateDeclaration(slots, fixture.wildRank);
      
      expect(result.valid).toBe(fixture.valid);
      
      if (fixture.valid) {
        expect(result.reasons).toBeUndefined();
      } else {
        expect(result.reasons).toBeDefined();
        expect(result.reasons?.length).toBeGreaterThan(0);
      }
    }
  });

  it('returns WRONG_SLOT_SIZES alone when sizes != [3,3,3,4]', () => {
    // Fixture 4: slots with size [5,3,3,3]
    const slots = [
      ['5H', '6H', '7H', '8H', '9H'].map(parseCardShorthand),
      ['AS', '2S', '3S'].map(parseCardShorthand),
      ['9D', '9C', '9S'].map(parseCardShorthand),
      ['KD', 'KH', 'KS'].map(parseCardShorthand),
    ];
    
    const result = evaluateDeclaration(slots, 8);
    
    expect(result.valid).toBe(false);
    expect(result.reasons).toBeDefined();
    expect(result.reasons?.length).toBe(1);
    expect(result.reasons?.[0]?.reason).toBe('WRONG_SLOT_SIZES');
  });

  it('returns WRONG_SLOT_SIZES alone when only 2 cards in a slot', () => {
    // Fixture 7: slots with size [2,3,3,4]
    const slots = [
      ['5H', '6H'].map(parseCardShorthand),
      ['AS', '2S', '3S'].map(parseCardShorthand),
      ['9D', '9C', '9S'].map(parseCardShorthand),
      ['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];
    
    const result = evaluateDeclaration(slots, 8);
    
    expect(result.valid).toBe(false);
    expect(result.reasons).toBeDefined();
    expect(result.reasons?.length).toBe(1);
    expect(result.reasons?.[0]?.reason).toBe('WRONG_SLOT_SIZES');
  });

  it('returns INVALID_MELD with slotIndex for each bad slot', () => {
    // Fixture 5: slot 0 is invalid (mixed suits)
    const slots = [
      ['5H', '6S', '7H'].map(parseCardShorthand),
      ['AS', '2S', '3S'].map(parseCardShorthand),
      ['9D', '9C', '9S'].map(parseCardShorthand),
      ['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];
    
    const result = evaluateDeclaration(slots, 8);
    
    expect(result.valid).toBe(false);
    
    expect(result.reasons).toBeDefined();
    const invalidMeldReasons = result.reasons?.filter(
      (r): r is { reason: 'INVALID_MELD'; slotIndex: number } => 
        r.reason === 'INVALID_MELD'
    );
    
    expect(invalidMeldReasons).toBeDefined();
    expect(invalidMeldReasons?.length).toBe(1);
    expect(invalidMeldReasons?.[0]?.slotIndex).toBe(0);
  });

  it('returns NO_PURE_SEQUENCE when no pure sequence exists', () => {
    // Fixture 2: all impure/sets, no pure
    const slots = [
      ['5H', 'JK', '7H'].map(parseCardShorthand),
      ['AS', '2S', 'JK'].map(parseCardShorthand),
      ['9D', '9C', '9S'].map(parseCardShorthand),
      ['KD', 'KH', 'KS', '8C'].map(parseCardShorthand),
    ];
    
    const result = evaluateDeclaration(slots, 8);
    
    expect(result.valid).toBe(false);
    expect(result.reasons).toBeDefined();
    
    const hasNoPure = result.reasons?.some((r) => r.reason === 'NO_PURE_SEQUENCE');
    expect(hasNoPure).toBe(true);
  });

  it('returns NEED_SECOND_SEQUENCE when only one sequence exists', () => {
    // Fixture 3: one pure sequence, rest are sets
    const slots = [
      ['5H', '6H', '7H'].map(parseCardShorthand),
      ['9D', '9C', '9S'].map(parseCardShorthand),
      ['KD', 'KH', 'KS'].map(parseCardShorthand),
      ['2C', '2D', '2H', '2S'].map(parseCardShorthand),
    ];
    
    const result = evaluateDeclaration(slots, 8);
    
    expect(result.valid).toBe(false);
    expect(result.reasons).toBeDefined();
    
    const needsSecond = result.reasons?.some((r) => r.reason === 'NEED_SECOND_SEQUENCE');
    expect(needsSecond).toBe(true);
  });

  it('returns multiple reasons when multiple failures exist', () => {
    // Fixture 9: invalid meld in slot 0 + no pure sequence
    const slots = [
      ['JK', 'JK', 'JK'].map(parseCardShorthand),
      ['5H', 'JK', '7H'].map(parseCardShorthand),
      ['9D', '9C', '9S'].map(parseCardShorthand),
      ['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];
    
    const result = evaluateDeclaration(slots, 8);
    
    expect(result.valid).toBe(false);
    expect(result.reasons).toBeDefined();
    expect(result.reasons?.length).toBeGreaterThan(1);
    
    const hasInvalidMeld = result.reasons?.some(
      (r) => r.reason === 'INVALID_MELD' && r.slotIndex === 0
    );
    expect(hasInvalidMeld).toBe(true);
    
    const hasNoPure = result.reasons?.some((r) => r.reason === 'NO_PURE_SEQUENCE');
    expect(hasNoPure).toBe(true);
  });

  it('returns valid for correct declaration with 2 pure sequences', () => {
    // Fixture 6: two pure sequences, one set
    const slots = [
      ['AH', '2H', '3H'].map(parseCardShorthand),
      ['5C', '6C', '7C'].map(parseCardShorthand),
      ['9H', '9S', '9D'].map(parseCardShorthand),
      ['KH', 'KS', 'KD', 'KC'].map(parseCardShorthand),
    ];
    
    const result = evaluateDeclaration(slots, 10);
    
    expect(result.valid).toBe(true);
    expect(result.reasons).toBeUndefined();
  });

  it('returns valid for correct declaration with pure + impure sequences', () => {
    // Fixture 1: one pure, one impure, two sets
    const slots = [
      ['5H', '6H', '7H'].map(parseCardShorthand),
      ['AS', '2S', '3S'].map(parseCardShorthand),
      ['9D', '9C', '9S'].map(parseCardShorthand),
      ['KD', 'KH', 'KS', 'JK'].map(parseCardShorthand),
    ];
    
    const result = evaluateDeclaration(slots, 8);
    
    expect(result.valid).toBe(true);
    expect(result.reasons).toBeUndefined();
  });

  it('handles empty slots array', () => {
    const result = evaluateDeclaration([], 8);
    
    expect(result.valid).toBe(false);
    expect(result.reasons).toBeDefined();
    
    const hasWrongSizes = result.reasons?.some((r) => r.reason === 'WRONG_SLOT_SIZES');
    expect(hasWrongSizes).toBe(true);
  });

  it('handles slots with wrong number of groups', () => {
    const slots = [
      ['5H', '6H', '7H'].map(parseCardShorthand),
      ['AS', '2S', '3S'].map(parseCardShorthand),
      ['9D', '9C', '9S'].map(parseCardShorthand),
    ];
    
    const result = evaluateDeclaration(slots, 8);
    
    expect(result.valid).toBe(false);
    expect(result.reasons).toBeDefined();
    
    const hasWrongSizes = result.reasons?.some((r) => r.reason === 'WRONG_SLOT_SIZES');
    expect(hasWrongSizes).toBe(true);
  });
});

describe('canDeclare', () => {
  it('returns true for valid declarations', () => {
    const validFixtures = declarationsFixtures.filter((f) => f.valid);
    
    for (const fixture of validFixtures) {
      const slots = fixture.slots.map((slot) => 
        slot.map(parseCardShorthand)
      );
      
      const result = canDeclare(slots, fixture.wildRank);
      expect(result).toBe(true);
    }
  });

  it('returns false for invalid declarations', () => {
    const invalidFixtures = declarationsFixtures.filter((f) => !f.valid);
    
    for (const fixture of invalidFixtures) {
      const slots = fixture.slots.map((slot) => 
        slot.map(parseCardShorthand)
      );
      
      const result = canDeclare(slots, fixture.wildRank);
      expect(result).toBe(false);
    }
  });

  it('returns boolean value', () => {
    const slots = [
      ['5H', '6H', '7H'].map(parseCardShorthand),
      ['AS', '2S', '3S'].map(parseCardShorthand),
      ['9D', '9C', '9S'].map(parseCardShorthand),
      ['KD', 'KH', 'KS', 'JK'].map(parseCardShorthand),
    ];
    
    const result = canDeclare(slots, 8);
    expect(typeof result).toBe('boolean');
  });
});
