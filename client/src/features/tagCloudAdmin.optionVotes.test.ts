import { describe, expect, it } from "vitest";
import { setOptionVoteCountOverrideRow } from "./tagCloudAdmin";

describe("setOptionVoteCountOverrideRow", () => {
  it("stores delta from live to display count", () => {
    expect(setOptionVoteCountOverrideRow([], "opt-a", 10, 33)).toEqual([
      { text: "opt-a", count: 23, mode: "delta" },
    ]);
  });

  it("removes override when display equals live", () => {
    expect(
      setOptionVoteCountOverrideRow([{ text: "opt-a", count: 5, mode: "delta" }], "opt-a", 10, 10),
    ).toEqual([]);
  });

  it("replaces previous delta for the same option", () => {
    expect(
      setOptionVoteCountOverrideRow(
        [
          { text: "opt-a", count: 1, mode: "delta" },
          { text: "opt-b", count: 2, mode: "delta" },
        ],
        "opt-a",
        0,
        33,
      ),
    ).toEqual([
      { text: "opt-b", count: 2, mode: "delta" },
      { text: "opt-a", count: 33, mode: "delta" },
    ]);
  });

  it("allows negative delta when display is below live", () => {
    expect(setOptionVoteCountOverrideRow([], "opt-a", 20, 5)).toEqual([
      { text: "opt-a", count: -15, mode: "delta" },
    ]);
  });
});
