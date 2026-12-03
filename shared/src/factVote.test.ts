import { describe, expect, it } from "vitest";
import {
  computeFactPrimaryPercent,
  normalizeFactProjectorOrientation,
  roundFactPercent,
} from "./factVote.js";

describe("factVote", () => {
  it("computes primary percent from two option counts", () => {
    expect(computeFactPrimaryPercent(78, 22)).toBe(78);
    expect(computeFactPrimaryPercent(0, 0)).toBe(0);
    expect(computeFactPrimaryPercent(1, 1)).toBe(50);
  });

  it("normalizes orientation", () => {
    expect(normalizeFactProjectorOrientation("horizontal")).toBe("horizontal");
    expect(normalizeFactProjectorOrientation("vertical")).toBe("vertical");
    expect(normalizeFactProjectorOrientation(null)).toBe("vertical");
  });

  it("rounds percent into 0–100", () => {
    expect(roundFactPercent(77.6)).toBe(78);
    expect(roundFactPercent(-5)).toBe(0);
    expect(roundFactPercent(140)).toBe(100);
  });
});
