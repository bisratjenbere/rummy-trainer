import { describe, it, expect } from "vitest";
import {
  SLOT_SIZES,
  DECK_COUNT,
  MIN_NATURAL_CARDS,
  INVALID_DECLARATION_PENALTY,
  MAX_HAND_SCORE,
  MAX_TURNS,
} from "./constants";

describe("constants", () => {
  it("exports correct slot sizes", () => {
    expect(SLOT_SIZES).toEqual([3, 3, 3, 4]);
  });

  it("exports correct deck count", () => {
    expect(DECK_COUNT).toBe(2);
  });

  it("exports correct min natural cards", () => {
    expect(MIN_NATURAL_CARDS).toBe(1);
  });

  it("exports correct invalid declaration penalty", () => {
    expect(INVALID_DECLARATION_PENALTY).toBe(80);
  });

  it("exports correct max hand score", () => {
    expect(MAX_HAND_SCORE).toBe(80);
  });

  it("exports correct max turns", () => {
    expect(MAX_TURNS).toBe(100);
  });
});
