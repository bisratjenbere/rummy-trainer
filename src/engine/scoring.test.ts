import { describe, it, expect } from 'vitest';
import { scoreRound } from './scoring';
import { parseCardShorthand } from './meld-validators';
import { evaluateDeclaration } from './declaration';
import { INVALID_DECLARATION_PENALTY, MAX_HAND_SCORE } from './constants';

describe('scoreRound', () => {
  it('valid declaration: declarer scores 0, opponent scores handScore', () => {
    const declarerHand = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];
    
    const opponentHand = [
      ...['2H', '3H', '4H'].map(parseCardShorthand),
      ...['10D', 'JD', 'QD'].map(parseCardShorthand), // Not valid
      parseCardShorthand('KH'),
      parseCardShorthand('QH'),
      parseCardShorthand('JH'),
      parseCardShorthand('AH'),
      parseCardShorthand('9H'),
    ];
    
    const slots = [
      declarerHand.slice(0, 3),
      declarerHand.slice(3, 6),
      declarerHand.slice(6, 9),
      declarerHand.slice(9, 13),
    ];
    
    const declarationResult = evaluateDeclaration(slots, 8);
    const result = scoreRound('human', declarerHand, opponentHand, 8, declarationResult);
    
    expect(result.declarer).toBe('human');
    expect(result.winner).toBe('human');
    expect(result.humanScore).toBe(0);
    expect(result.aiScore).toBeGreaterThan(0);
    expect(result.aiScore).toBeLessThanOrEqual(MAX_HAND_SCORE);
    expect(result.declarationResult).toBe(declarationResult);
  });

  it('invalid declaration: declarer scores 80, opponent scores 0', () => {
    const declarerHand = [
      ...['5H', '6S', '7H'].map(parseCardShorthand), // Invalid (mixed suits)
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];
    
    const opponentHand = [
      ...['2H', '3H', '4H'].map(parseCardShorthand),
      ...['5D', '6D', '7D'].map(parseCardShorthand),
      ...['10C', 'JC', 'QC'].map(parseCardShorthand),
      ...['AH', 'AD', 'AC', 'AS'].map(parseCardShorthand),
    ];
    
    const slots = [
      declarerHand.slice(0, 3),
      declarerHand.slice(3, 6),
      declarerHand.slice(6, 9),
      declarerHand.slice(9, 13),
    ];
    
    const declarationResult = evaluateDeclaration(slots, 8);
    const result = scoreRound('ai', declarerHand, opponentHand, 8, declarationResult);
    
    expect(result.declarer).toBe('ai');
    expect(result.winner).toBe('human'); // Opponent wins
    expect(result.aiScore).toBe(INVALID_DECLARATION_PENALTY);
    expect(result.humanScore).toBe(0);
    expect(result.declarationResult).toBe(declarationResult);
  });

  it('includes declarer field in result', () => {
    const declarerHand = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];
    
    const opponentHand = [
      ...['2H', '3H', '4H'].map(parseCardShorthand),
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
      parseCardShorthand('7H'),
      parseCardShorthand('8H'),
      parseCardShorthand('9H'),
      parseCardShorthand('10H'),
      parseCardShorthand('JH'),
    ];
    
    const slots = [
      declarerHand.slice(0, 3),
      declarerHand.slice(3, 6),
      declarerHand.slice(6, 9),
      declarerHand.slice(9, 13),
    ];
    
    const declarationResult = evaluateDeclaration(slots, 8);
    const result = scoreRound('human', declarerHand, opponentHand, 8, declarationResult);
    
    expect(result).toHaveProperty('declarer');
    expect(result.declarer).toBe('human');
  });

  it('includes declarationResult in result', () => {
    const declarerHand = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];
    
    const opponentHand = [
      parseCardShorthand('2H'),
      parseCardShorthand('3H'),
      parseCardShorthand('4H'),
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
      parseCardShorthand('7H'),
      parseCardShorthand('8H'),
      parseCardShorthand('9H'),
      parseCardShorthand('10H'),
      parseCardShorthand('JH'),
      parseCardShorthand('QH'),
      parseCardShorthand('KH'),
      parseCardShorthand('AH'),
    ];
    
    const slots = [
      declarerHand.slice(0, 3),
      declarerHand.slice(3, 6),
      declarerHand.slice(6, 9),
      declarerHand.slice(9, 13),
    ];
    
    const declarationResult = evaluateDeclaration(slots, 8);
    const result = scoreRound('ai', declarerHand, opponentHand, 8, declarationResult);
    
    expect(result).toHaveProperty('declarationResult');
    expect(result.declarationResult).toBe(declarationResult);
  });

  it('opponent score never exceeds 80', () => {
    const declarerHand = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];
    
    // Opponent has all high-value cards (should exceed 80 points raw)
    const opponentHand = [
      parseCardShorthand('KH'),
      parseCardShorthand('QH'),
      parseCardShorthand('JH'),
      parseCardShorthand('10H'),
      parseCardShorthand('AH'),
      parseCardShorthand('KD'),
      parseCardShorthand('QD'),
      parseCardShorthand('JD'),
      parseCardShorthand('10D'),
      parseCardShorthand('AD'),
      parseCardShorthand('KC'),
      parseCardShorthand('QC'),
      parseCardShorthand('JC'),
    ];
    
    const slots = [
      declarerHand.slice(0, 3),
      declarerHand.slice(3, 6),
      declarerHand.slice(6, 9),
      declarerHand.slice(9, 13),
    ];
    
    const declarationResult = evaluateDeclaration(slots, 8);
    const result = scoreRound('human', declarerHand, opponentHand, 8, declarationResult);
    
    expect(result.aiScore).toBeLessThanOrEqual(MAX_HAND_SCORE);
  });

  it('winner is set correctly when human declares validly', () => {
    const declarerHand = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];
    
    const opponentHand = [
      parseCardShorthand('2H'),
      parseCardShorthand('3H'),
      parseCardShorthand('4H'),
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
      parseCardShorthand('7H'),
      parseCardShorthand('8H'),
      parseCardShorthand('9H'),
      parseCardShorthand('10H'),
      parseCardShorthand('JH'),
      parseCardShorthand('QH'),
      parseCardShorthand('KH'),
      parseCardShorthand('AH'),
    ];
    
    const slots = [
      declarerHand.slice(0, 3),
      declarerHand.slice(3, 6),
      declarerHand.slice(6, 9),
      declarerHand.slice(9, 13),
    ];
    
    const declarationResult = evaluateDeclaration(slots, 8);
    const result = scoreRound('human', declarerHand, opponentHand, 8, declarationResult);
    
    expect(result.winner).toBe('human');
  });

  it('winner is set correctly when AI declares validly', () => {
    const declarerHand = [
      ...['5H', '6H', '7H'].map(parseCardShorthand),
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];
    
    const opponentHand = [
      parseCardShorthand('2H'),
      parseCardShorthand('3H'),
      parseCardShorthand('4H'),
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
      parseCardShorthand('7H'),
      parseCardShorthand('8H'),
      parseCardShorthand('9H'),
      parseCardShorthand('10H'),
      parseCardShorthand('JH'),
      parseCardShorthand('QH'),
      parseCardShorthand('KH'),
      parseCardShorthand('AH'),
    ];
    
    const slots = [
      declarerHand.slice(0, 3),
      declarerHand.slice(3, 6),
      declarerHand.slice(6, 9),
      declarerHand.slice(9, 13),
    ];
    
    const declarationResult = evaluateDeclaration(slots, 8);
    const result = scoreRound('ai', declarerHand, opponentHand, 8, declarationResult);
    
    expect(result.winner).toBe('ai');
  });

  it('winner is opponent when human declares invalidly', () => {
    const declarerHand = [
      ...['5H', '6S', '7H'].map(parseCardShorthand), // Invalid
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];
    
    const opponentHand = [
      parseCardShorthand('2H'),
      parseCardShorthand('3H'),
      parseCardShorthand('4H'),
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
      parseCardShorthand('7H'),
      parseCardShorthand('8H'),
      parseCardShorthand('9H'),
      parseCardShorthand('10H'),
      parseCardShorthand('JH'),
      parseCardShorthand('QH'),
      parseCardShorthand('KH'),
      parseCardShorthand('AH'),
    ];
    
    const slots = [
      declarerHand.slice(0, 3),
      declarerHand.slice(3, 6),
      declarerHand.slice(6, 9),
      declarerHand.slice(9, 13),
    ];
    
    const declarationResult = evaluateDeclaration(slots, 8);
    const result = scoreRound('human', declarerHand, opponentHand, 8, declarationResult);
    
    expect(result.winner).toBe('ai');
  });

  it('winner is opponent when AI declares invalidly', () => {
    const declarerHand = [
      ...['5H', '6S', '7H'].map(parseCardShorthand), // Invalid
      ...['AS', '2S', '3S'].map(parseCardShorthand),
      ...['9D', '9C', '9S'].map(parseCardShorthand),
      ...['KD', 'KH', 'KS', 'KC'].map(parseCardShorthand),
    ];
    
    const opponentHand = [
      parseCardShorthand('2H'),
      parseCardShorthand('3H'),
      parseCardShorthand('4H'),
      parseCardShorthand('5H'),
      parseCardShorthand('6H'),
      parseCardShorthand('7H'),
      parseCardShorthand('8H'),
      parseCardShorthand('9H'),
      parseCardShorthand('10H'),
      parseCardShorthand('JH'),
      parseCardShorthand('QH'),
      parseCardShorthand('KH'),
      parseCardShorthand('AH'),
    ];
    
    const slots = [
      declarerHand.slice(0, 3),
      declarerHand.slice(3, 6),
      declarerHand.slice(6, 9),
      declarerHand.slice(9, 13),
    ];
    
    const declarationResult = evaluateDeclaration(slots, 8);
    const result = scoreRound('ai', declarerHand, opponentHand, 8, declarationResult);
    
    expect(result.winner).toBe('human');
  });
});
