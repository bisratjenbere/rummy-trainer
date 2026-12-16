import { describe, it, expect } from 'vitest';
import { createDecks, applyWildRank } from './cards';

describe('createDecks', () => {
  it('returns exactly 106 cards', () => {
    const cards = createDecks();
    expect(cards).toHaveLength(106);
  });

  it('contains 2 decks × 52 suited cards + 2 printed jokers', () => {
    const cards = createDecks();
    const printedJokers = cards.filter((c) => c.isPrintedJoker);
    const suitedCards = cards.filter((c) => !c.isPrintedJoker);
    
    expect(printedJokers).toHaveLength(2);
    expect(suitedCards).toHaveLength(104); // 2 × 52
  });

  it('assigns unique ids in correct format', () => {
    const cards = createDecks();
    const ids = cards.map((c) => c.id);
    const uniqueIds = new Set(ids);
    
    expect(uniqueIds.size).toBe(106);
    
    // Check format: deck{1|2}_{suit}_{rank} or deck{1|2}_joker_0
    for (const card of cards) {
      if (card.isPrintedJoker) {
        expect(card.id).toMatch(/^deck[12]_joker_0$/);
      } else {
        expect(card.id).toMatch(/^deck[12]_(hearts|diamonds|clubs|spades)_\d{1,2}$/);
      }
    }
  });

  it('assigns correct points: A,K,Q,J,10 = 10; 2-9 = face value; jokers = 0', () => {
    const cards = createDecks();
    
    for (const card of cards) {
      if (card.isPrintedJoker) {
        expect(card.points).toBe(0);
      } else if (card.rank === 1 || card.rank >= 10) {
        // A, 10, J, Q, K = 10 points
        expect(card.points).toBe(10);
      } else {
        // 2-9 = face value
        expect(card.points).toBe(card.rank);
      }
    }
  });

  it('sets printed jokers with correct properties', () => {
    const cards = createDecks();
    const printedJokers = cards.filter((c) => c.isPrintedJoker);
    
    expect(printedJokers).toHaveLength(2);
    
    for (const joker of printedJokers) {
      expect(joker.suit).toBe('joker');
      expect(joker.rank).toBe(0);
      expect(joker.isPrintedJoker).toBe(true);
      expect(joker.isWildJoker).toBe(false);
      expect(joker.points).toBe(0);
    }
  });

  it('initializes all non-joker cards with isPrintedJoker: false, isWildJoker: false', () => {
    const cards = createDecks();
    const nonJokers = cards.filter((c) => !c.isPrintedJoker);
    
    for (const card of nonJokers) {
      expect(card.isPrintedJoker).toBe(false);
      expect(card.isWildJoker).toBe(false);
    }
  });

  it('creates cards from all 4 suits and ranks 1-13', () => {
    const cards = createDecks();
    const suits = ['hearts', 'diamonds', 'clubs', 'spades'] as const;
    
    for (const suit of suits) {
      for (let rank = 1; rank <= 13; rank++) {
        const matchingCards = cards.filter(
          (c) => c.suit === suit && c.rank === rank
        );
        expect(matchingCards).toHaveLength(2); // 2 decks
      }
    }
  });
});

describe('applyWildRank', () => {
  it('sets isWildJoker: true and points: 0 for cards matching wildRank', () => {
    const cards = createDecks();
    const updated = applyWildRank(cards, 8);
    
    const eights = updated.filter((c) => c.rank === 8 && !c.isPrintedJoker);
    
    for (const card of eights) {
      expect(card.isWildJoker).toBe(true);
      expect(card.points).toBe(0);
    }
    
    // Should have 8 eights (2 decks × 4 suits)
    expect(eights).toHaveLength(8);
  });

  it('leaves printed jokers unchanged', () => {
    const cards = createDecks();
    const updated = applyWildRank(cards, 7);
    
    const printedJokers = updated.filter((c) => c.isPrintedJoker);
    
    for (const joker of printedJokers) {
      expect(joker.isPrintedJoker).toBe(true);
      expect(joker.isWildJoker).toBe(false);
      expect(joker.points).toBe(0);
      expect(joker.suit).toBe('joker');
      expect(joker.rank).toBe(0);
    }
  });

  it('restores points and flags for non-wild cards', () => {
    const cards = createDecks();
    const updated = applyWildRank(cards, 5);
    
    const sixes = updated.filter((c) => c.rank === 6);
    
    for (const card of sixes) {
      expect(card.isWildJoker).toBe(false);
      expect(card.points).toBe(6); // face value
    }
  });

  it('allows idempotent application: applyWildRank(applyWildRank(cards, 7), 9) restores 7s points', () => {
    const cards = createDecks();
    
    // Apply wildRank 7
    const withSevens = applyWildRank(cards, 7);
    const sevens1 = withSevens.filter((c) => c.rank === 7);
    for (const card of sevens1) {
      expect(card.isWildJoker).toBe(true);
      expect(card.points).toBe(0);
    }
    
    // Apply wildRank 9 (sevens should be restored)
    const withNines = applyWildRank(withSevens, 9);
    const sevens2 = withNines.filter((c) => c.rank === 7);
    for (const card of sevens2) {
      expect(card.isWildJoker).toBe(false);
      expect(card.points).toBe(7); // face value restored
    }
    
    const nines = withNines.filter((c) => c.rank === 9);
    for (const card of nines) {
      expect(card.isWildJoker).toBe(true);
      expect(card.points).toBe(0);
    }
  });

  it('throws RangeError for wildRank < 1', () => {
    const cards = createDecks();
    expect(() => applyWildRank(cards, 0)).toThrow(RangeError);
    expect(() => applyWildRank(cards, -1)).toThrow(RangeError);
  });

  it('throws RangeError for wildRank > 13', () => {
    const cards = createDecks();
    expect(() => applyWildRank(cards, 14)).toThrow(RangeError);
    expect(() => applyWildRank(cards, 100)).toThrow(RangeError);
  });

  it('does not mutate input array', () => {
    const cards = createDecks();
    const original = cards[0];
    
    if (!original) {
      throw new Error('Expected cards[0] to exist');
    }
    
    const originalIsWild = original.isWildJoker;
    const originalPoints = original.points;
    
    applyWildRank(cards, original.rank === 7 ? 7 : 8);
    
    // Original should be unchanged
    const firstCard = cards[0];
    if (!firstCard) {
      throw new Error('Expected cards[0] to exist after applyWildRank');
    }
    
    expect(firstCard.isWildJoker).toBe(originalIsWild);
    expect(firstCard.points).toBe(originalPoints);
  });

  it('recalculates points from base rank each time', () => {
    const cards = createDecks();
    
    // King (rank 13) should have 10 points
    const kings1 = cards.filter((c) => c.rank === 13);
    const firstKing = kings1[0];
    if (!firstKing) {
      throw new Error('Expected at least one king');
    }
    expect(firstKing.points).toBe(10);
    
    // After applying wildRank 13, kings become wild (0 points)
    const withThirteens = applyWildRank(cards, 13);
    const kings2 = withThirteens.filter((c) => c.rank === 13);
    for (const king of kings2) {
      expect(king.points).toBe(0);
      expect(king.isWildJoker).toBe(true);
    }
    
    // After applying wildRank 5, kings restore to 10 points
    const withFives = applyWildRank(withThirteens, 5);
    const kings3 = withFives.filter((c) => c.rank === 13);
    for (const king of kings3) {
      expect(king.points).toBe(10);
      expect(king.isWildJoker).toBe(false);
    }
  });

  it('maintains card identity and other properties', () => {
    const cards = createDecks();
    const updated = applyWildRank(cards, 10);
    
    expect(updated).toHaveLength(106);
    
    for (let i = 0; i < cards.length; i++) {
      const originalCard = cards[i];
      const updatedCard = updated[i];
      
      if (!originalCard || !updatedCard) {
        throw new Error(`Expected cards at index ${i} to exist`);
      }
      
      expect(updatedCard.id).toBe(originalCard.id);
      expect(updatedCard.suit).toBe(originalCard.suit);
      expect(updatedCard.rank).toBe(originalCard.rank);
      expect(updatedCard.isPrintedJoker).toBe(originalCard.isPrintedJoker);
    }
  });
});
