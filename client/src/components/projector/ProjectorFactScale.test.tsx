// @vitest-environment jsdom

import { createTheme, ThemeProvider } from "@mui/material/styles";
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FACT_SEGMENT_COUNT } from "../../features/voteUi/factScaleUi";
import { ProjectorFactScale } from "./ProjectorFactScale";

const theme = createTheme();

function renderScale(primaryPercent: number) {
  return render(
    <ThemeProvider theme={theme}>
      <ProjectorFactScale
        orientation="vertical"
        primaryLabel="Реальность"
        secondaryLabel="Фейк"
        primaryPercent={primaryPercent}
        voteOptionTextColor="#ffffff"
        voteProgressTrackColor="#333333"
        voteProgressBarColor="#1976d2"
      />
    </ThemeProvider>,
  );
}

describe("ProjectorFactScale", () => {
  it("renders option labels and rounded percent from live primaryPercent", () => {
    renderScale(77.6);
    expect(screen.getByText("Реальность")).toBeTruthy();
    expect(screen.getByText("Фейк")).toBeTruthy();
    expect(screen.getByText("78%")).toBeTruthy();
  });

  it("updates callout percent when primaryPercent changes (no client sample lag)", () => {
    const { rerender } = renderScale(25);
    expect(screen.getByText("25%")).toBeTruthy();

    rerender(
      <ThemeProvider theme={theme}>
        <ProjectorFactScale
          orientation="vertical"
          primaryLabel="Реальность"
          secondaryLabel="Фейк"
          primaryPercent={60}
          voteOptionTextColor="#ffffff"
          voteProgressTrackColor="#333333"
          voteProgressBarColor="#1976d2"
        />
      </ThemeProvider>,
    );

    expect(screen.getByText("60%")).toBeTruthy();
    expect(screen.queryByText("25%")).toBeNull();
  });

  it("fills segmented track from live percent without waiting for an interval", async () => {
    renderScale(50);
    await act(async () => {
      await Promise.resolve();
    });

    const filled = document.querySelectorAll('[data-fact-filled="1"]');
    const partial = document.querySelectorAll('[data-fact-filled="partial"]');
    const empty = document.querySelectorAll('[data-fact-filled="0"]');

    expect(filled.length + partial.length + empty.length).toBe(FACT_SEGMENT_COUNT);
    expect(filled.length).toBe(FACT_SEGMENT_COUNT / 2);
    expect(empty.length).toBe(FACT_SEGMENT_COUNT / 2);
  });
});
