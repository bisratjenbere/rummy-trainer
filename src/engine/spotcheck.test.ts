import { describe, it, expect } from "vitest";
import { classifyMeld } from "./classify";
import { deadwood, bestDiscard, handScore } from "./partition";
import { canDeclare, evaluateDeclaration } from "./declaration";
import { arrangeHand } from "./arrange";
import { sequenceOuts, countOuts } from "./outs";
import { isNearSameSuit } from "./proximity";
import { parseCardShorthand } from "./meld-validators";
import { createDecks, applyWildRank } from "./cards";

function parseHand(strs: string[], _wildRank: number) {
  return strs.map((s) => parseCardShorthand(s));
}

describe("Spot checks", () => {
  it("classifyMeld: 7H 7S 7D (wild 7) -> SET", () => {
    const cards = parseHand(["7H", "7S", "7D"], 7);
    const result = classifyMeld(cards, 7);
    expect(result.kind).toBe("SET");
  });

  it("classifyMeld: 6H 7D 8H (wild 7) -> IMPURE_SEQUENCE", () => {
    const cards = parseHand(["6H", "7D", "8H"], 7);
    const result = classifyMeld(cards, 7);
    expect(result.kind).toBe("IMPURE_SEQUENCE");
  });

  it("classifyMeld: 6H 7D 9H (wild 7) -> INVALID", () => {
    const cards = parseHand(["6H", "7D", "9H"], 7);
    const result = classifyMeld(cards, 7);
    expect(result.kind).toBe("INVALID");
  });

  it("classifyMeld: 9H JK JK -> IMPURE_SEQUENCE", () => {
    const cards = parseHand(["9H", "JK", "JK"], 8);
    const result = classifyMeld(cards, 8);
    expect(result.kind).toBe("IMPURE_SEQUENCE");
  });

  it("classifyMeld: JK JK JK -> INVALID", () => {
    const cards = parseHand(["JK", "JK", "JK"], 8);
    const result = classifyMeld(cards, 8);
    expect(result.kind).toBe("INVALID");
  });

  it("classifyMeld: KS AS 2S -> INVALID", () => {
    const cards = parseHand(["KS", "AS", "2S"], 8);
    const result = classifyMeld(cards, 8);
    expect(result.kind).toBe("INVALID");
  });

  it("Hand A = 5H 6H 7H AS 2S 3S 9D 9C 9S KD KH KS 4C: deadwood 4", () => {
    const cards = parseHand(
      ["5H", "6H", "7H", "AS", "2S", "3S", "9D", "9C", "9S", "KD", "KH", "KS", "4C"],
      8
    );
    expect(deadwood(cards, 8)).toBe(4);
  });

  it("Hand A + KC (14 cards): bestDiscard card is 4C, deadwood 0", () => {
    const cards = parseHand(
      ["5H", "6H", "7H", "AS", "2S", "3S", "9D", "9C", "9S", "KD", "KH", "KS", "4C", "KC"],
      8
    );
    const result = bestDiscard(cards, 8);
    expect(result.card.rank).toBe(4);
    expect(result.card.suit).toBe("clubs");
    expect(result.deadwood).toBe(0);
  });

  it("Hand A + KC: arrangeHand gives slots that pass canDeclare", () => {
    const cards = parseHand(
      ["5H", "6H", "7H", "AS", "2S", "3S", "9D", "9C", "9S", "KD", "KH", "KS", "4C", "KC"],
      8
    );
    const arranged = arrangeHand(cards, 8);
    expect(canDeclare(arranged.slots, 8)).toBe(true);
  });

  it("5H JK 7H / AS 2S JK / 9D 9C 9S / KD KH KS 8C: deadwood 81, handScore 80", () => {
    const cards = parseHand(
      ["5H", "JK", "7H", "AS", "2S", "JK", "9D", "9C", "9S", "KD", "KH", "KS", "8C"],
      8
    );
    expect(deadwood(cards, 8)).toBe(81);
    expect(handScore(cards, 8)).toBe(80);
  });

  it("5H JK 7H / AS 2S JK / 9D 9C 9S / KD KH KS 8C: evaluateDeclaration reports NO_PURE_SEQUENCE", () => {
    const slot1 = parseHand(["5H", "JK", "7H"], 8);
    const slot2 = parseHand(["AS", "2S", "JK"], 8);
    const slot3 = parseHand(["9D", "9C", "9S"], 8);
    const slot4 = parseHand(["KD", "KH", "KS", "8C"], 8);
    const result = evaluateDeclaration([slot1, slot2, slot3, slot4], 8);
    expect(result.valid).toBe(false);
    expect(result.reasons?.some((r) => r.reason === "NO_PURE_SEQUENCE")).toBe(true);
  });

  it("5H 6H 7H / 9D 9C 9S / KD KH KS / 2C 2D 2H 2S: evaluateDeclaration reports NEED_SECOND_SEQUENCE", () => {
    const slot1 = parseHand(["5H", "6H", "7H"], 8);
    const slot2 = parseHand(["9D", "9C", "9S"], 8);
    const slot3 = parseHand(["KD", "KH", "KS"], 8);
    const slot4 = parseHand(["2C", "2D", "2H", "2S"], 8);
    const result = evaluateDeclaration([slot1, slot2, slot3, slot4], 8);
    expect(result.valid).toBe(false);
    expect(result.reasons?.some((r) => r.reason === "NEED_SECOND_SEQUENCE")).toBe(true);
  });

  it("5H 6H 7H / 9D 9C 9S / KD KH KS / 2C 2D 2H 2S: hand's deadwood is 65", () => {
    const cards = parseHand(
      ["5H", "6H", "7H", "9D", "9C", "9S", "KD", "KH", "KS", "2C", "2D", "2H", "2S"],
      8
    );
    expect(deadwood(cards, 8)).toBe(65);
  });

  it("sequenceOuts(2H,3H) -> AH,4H", () => {
    const cards = parseHand(["2H", "3H"], 8);
    const outs = sequenceOuts(cards[0]!, cards[1]!);
    expect(outs.length).toBe(2);
    expect(outs.some((c) => c.rank === 1 && c.suit === "hearts")).toBe(true);
    expect(outs.some((c) => c.rank === 4 && c.suit === "hearts")).toBe(true);
  });

  it("sequenceOuts(KH,AH) -> QH", () => {
    const cards = parseHand(["KH", "AH"], 8);
    const outs = sequenceOuts(cards[0]!, cards[1]!);
    expect(outs.length).toBe(1);
    expect(outs[0]!.rank).toBe(12);
    expect(outs[0]!.suit).toBe("hearts");
  });

  it("isNearSameSuit(AS,QS,2) -> true", () => {
    const cards = parseHand(["AS", "QS"], 8);
    expect(isNearSameSuit(cards[0]!, cards[1]!, 2)).toBe(true);
  });

  it("isNearSameSuit(KH,AH,1) -> true", () => {
    const cards = parseHand(["KH", "AH"], 8);
    expect(isNearSameSuit(cards[0]!, cards[1]!, 1)).toBe(true);
  });

  it("countOuts on 6H 7H 6S finds one Triangle with outs 5H, 8H, 6D, 6C", () => {
    const cards = parseHand(["6H", "7H", "6S"], 8);
    const result = countOuts(cards, 8);
    expect(result.triangles.length).toBe(1);
    const triangle = result.triangles[0]!;
    expect(triangle.outs.length).toBe(4);
    expect(triangle.outs.some((c) => c.rank === 5 && c.suit === "hearts")).toBe(true);
    expect(triangle.outs.some((c) => c.rank === 8 && c.suit === "hearts")).toBe(true);
    expect(triangle.outs.some((c) => c.rank === 6 && c.suit === "diamonds")).toBe(true);
    expect(triangle.outs.some((c) => c.rank === 6 && c.suit === "clubs")).toBe(true);
  });

  it("countOuts on AH 2H 2S (edge pair + third) is NOT a triangle", () => {
    const cards = parseHand(["AH", "2H", "2S"], 8);
    const result = countOuts(cards, 8);
    // AH 2H is an edge pair (only 1 out: 3H), so not open-ended, so not a triangle
    expect(result.triangles.length).toBe(0);
    expect(result.edgePairs.length).toBe(1);
  });

  it("countOuts on 6H 7H 6H (duplicate card) is NOT a triangle", () => {
    // This is an edge case - same card twice. The pair 6H-7H can't form a triangle with itself.
    const cards = parseHand(["6H", "7H", "6H"], 8);
    const result = countOuts(cards, 8);
    // The two 6H cards are from parseCardShorthand, different ids, so we have:
    // - pair 6H(1) 7H: open-ended
    // - pair 6H(2) 7H: open-ended
    // - 6H(1) can be third card for 6H(2)-7H but they're same suit, so isSameRankOtherSuit fails
    expect(result.triangles.length).toBe(0);
  });

  it("applyWildRank(applyWildRank(deck, 7), 9) restores the points of every 7", () => {
    const decks = createDecks();
    const withWild7 = applyWildRank(decks, 7);
    const withWild9 = applyWildRank(withWild7, 9);

    // Check that 7s have their original points restored
    const sevens = withWild9.filter((c) => c.rank === 7 && c.suit !== "joker");
    expect(sevens.every((c) => c.points === 7)).toBe(true);
    expect(sevens.every((c) => !c.isWildJoker)).toBe(true);

    // Check that 9s are now wild
    const nines = withWild9.filter((c) => c.rank === 9 && c.suit !== "joker");
    expect(nines.every((c) => c.points === 0)).toBe(true);
    expect(nines.every((c) => c.isWildJoker)).toBe(true);
  });
});
