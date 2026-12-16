import type { Card, ArrangedHand } from './types';
import { bestPartition, bestDiscard } from './partition';
import { compareCardIds } from './utils';
import { SLOT_SIZES } from './constants';

/**
 * Arranges a hand of 13 or 14 cards into 4 slots of sizes [3,3,3,4].
 * 
 * For 13 cards:
 * - Runs bestPartition to find optimal melds
 * - Places 4-card melds in slot 3
 * - Places 3-card melds in slots 0-2
 * - Fills remaining positions with deadwood cards
 * 
 * For 14 cards:
 * - Uses bestDiscard to find the best card to remove
 * - Arranges the remaining 13 cards
 * - Returns the discarded card as drawnCard
 * 
 * @param cards - Array of 13 or 14 cards
 * @param wildRank - Current wild rank (1-13)
 * @returns ArrangedHand with slots and optional drawnCard
 */
export function arrangeHand(cards: readonly Card[], wildRank: number): ArrangedHand {
  // Sort cards by id on entry
  const sortedCards = [...cards].sort(compareCardIds);
  
  // Handle 14 cards: find best discard
  if (sortedCards.length === 14) {
    const discardResult = bestDiscard(sortedCards, wildRank);
    const arranged13 = arrangeHand(discardResult.rest, wildRank);
    
    return {
      slots: arranged13.slots,
      drawnCard: discardResult.card,
    };
  }
  
  // Handle 13 cards
  if (sortedCards.length !== 13) {
    throw new Error(`arrangeHand requires 13 or 14 cards, got ${sortedCards.length}`);
  }
  
  // Get best partition
  const partition = bestPartition(sortedCards, wildRank);
  
  // Separate melds by size
  const melds3 = partition.melds.filter((m) => m.length === 3);
  const melds4 = partition.melds.filter((m) => m.length === 4);
  
  // Initialize slots
  const slots: Card[][] = [[], [], [], []];
  
  // Assign 4-card melds to slot 3
  if (melds4.length > 0) {
    const meld4 = melds4[0];
    if (meld4) {
      slots[3] = [...meld4];
    }
  }
  
  // Assign 3-card melds to slots 0-2
  let slotIndex = 0;
  for (const meld of melds3) {
    if (slotIndex < 3) {
      slots[slotIndex] = [...meld];
      slotIndex++;
    }
  }
  
  // Fill remaining slots with deadwood
  const deadwood = [...partition.deadwoodCards].sort(compareCardIds);
  let deadwoodIndex = 0;
  
  for (let i = 0; i < 4; i++) {
    const slot = slots[i];
    if (!slot) continue;
    
    const targetSize = SLOT_SIZES[i] ?? 3;
    
    while (slot.length < targetSize && deadwoodIndex < deadwood.length) {
      const card = deadwood[deadwoodIndex];
      if (card) {
        slot.push(card);
      }
      deadwoodIndex++;
    }
  }
  
  // If we still have unfilled slots, we need to move melds or add more deadwood
  // This can happen if we have more than one 4-meld or unusual configurations
  for (let i = 0; i < 4; i++) {
    const slot = slots[i];
    if (!slot) continue;
    
    const targetSize = SLOT_SIZES[i] ?? 3;
    
    // If slot is empty and we have melds left to assign
    if (slot.length === 0) {
      if (i === 3 && melds3.length > 3) {
        // Slot 3 needs 4 cards, use a 3-card meld + deadwood
        const extraMeld = melds3[3];
        if (extraMeld) {
          slots[i] = [...extraMeld];
        }
      }
      
      // Fill rest with deadwood
      while (slot.length < targetSize && deadwoodIndex < deadwood.length) {
        const card = deadwood[deadwoodIndex];
        if (card) {
          slot.push(card);
        }
        deadwoodIndex++;
      }
    }
  }
  
  // Ensure all slots have correct sizes by redistributing if needed
  ensureCorrectSizes(slots, sortedCards);
  
  return {
    slots: [
      slots[0] ?? [],
      slots[1] ?? [],
      slots[2] ?? [],
      slots[3] ?? [],
    ] as const,
  };
}

/**
 * Ensures slots have correct sizes [3,3,3,4] by redistributing cards if needed.
 */
function ensureCorrectSizes(slots: Card[][], allCards: readonly Card[]): void {
  const targetSizes = [3, 3, 3, 4];
  
  // Collect all cards currently in slots
  const inSlots = new Set<string>();
  for (const slot of slots) {
    for (const card of slot) {
      inSlots.add(card.id);
    }
  }
  
  // Find unassigned cards
  const unassigned = allCards.filter((c) => !inSlots.has(c.id));
  
  // Adjust each slot to target size
  for (let i = 0; i < 4; i++) {
    const slot = slots[i];
    const targetSize = targetSizes[i] ?? 3;
    
    if (!slot) {
      slots[i] = [];
      continue;
    }
    
    // Add cards if too few
    while (slot.length < targetSize && unassigned.length > 0) {
      const card = unassigned.shift();
      if (card) {
        slot.push(card);
        inSlots.add(card.id);
      }
    }
    
    // Remove cards if too many (shouldn't happen, but handle it)
    while (slot.length > targetSize) {
      const removed = slot.pop();
      if (removed) {
        unassigned.push(removed);
        inSlots.delete(removed.id);
      }
    }
  }
  
  // If we still have unassigned cards, distribute them
  for (const card of unassigned) {
    for (let i = 0; i < 4; i++) {
      const slot = slots[i];
      const targetSize = targetSizes[i] ?? 3;
      
      if (slot && slot.length < targetSize) {
        slot.push(card);
        break;
      }
    }
  }
}
