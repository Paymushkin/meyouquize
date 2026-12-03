// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";
import type { QuestionForm } from "../../admin/adminEventForm";
import { createAdminQuestionEditorTagCloudMutations } from "./adminQuestionEditorTagCloud";

function baseFactForm(overrides: Partial<QuestionForm> = {}): QuestionForm {
  return {
    id: "fact-1",
    text: "Факт?",
    type: "fact",
    editorQuizMode: false,
    points: 0,
    maxAnswers: 1,
    options: [
      { id: "reality", text: "Реальность", isCorrect: false },
      { id: "fake", text: "Фейк", isCorrect: false },
    ],
    optionVoteCountOverrides: [],
    ...overrides,
  };
}

describe("createAdminQuestionEditorTagCloudMutations option votes", () => {
  it("persists delta override snapshot from functional form update", () => {
    const persistCloudManualSnapshot = vi.fn();
    let forms: QuestionForm[] = [baseFactForm()];

    const mutations = createAdminQuestionEditorTagCloudMutations({
      questionForms: forms,
      questionResults: [],
      setQuestionForms: (updater) => {
        forms = typeof updater === "function" ? updater(forms) : updater;
      },
      setMessage: vi.fn(),
      persistCloudManualSnapshot,
      tagInputDialogQuestionIndex: null,
      setTagInputDialogQuestionIndex: vi.fn(),
      setTagResultsDialogQuestionIndex: vi.fn(),
      setTagResultsOrder: vi.fn(),
    });

    mutations.updateOptionVoteCountOverride(0, "reality", 0, 33);

    expect(forms[0]?.optionVoteCountOverrides).toEqual([
      { text: "reality", count: 33, mode: "delta" },
    ]);
    expect(persistCloudManualSnapshot).toHaveBeenCalledTimes(1);
    expect(persistCloudManualSnapshot).toHaveBeenCalledWith(forms);
  });

  it("clears option override and persists empty manual row removal path", () => {
    const persistCloudManualSnapshot = vi.fn();
    let forms: QuestionForm[] = [
      baseFactForm({
        optionVoteCountOverrides: [{ text: "reality", count: 10, mode: "delta" }],
      }),
    ];

    const mutations = createAdminQuestionEditorTagCloudMutations({
      questionForms: forms,
      questionResults: [],
      setQuestionForms: (updater) => {
        forms = typeof updater === "function" ? updater(forms) : updater;
      },
      setMessage: vi.fn(),
      persistCloudManualSnapshot,
      tagInputDialogQuestionIndex: null,
      setTagInputDialogQuestionIndex: vi.fn(),
      setTagResultsDialogQuestionIndex: vi.fn(),
      setTagResultsOrder: vi.fn(),
    });

    mutations.clearOptionVoteCountOverride(0, "reality");

    expect(forms[0]?.optionVoteCountOverrides).toEqual([]);
    expect(persistCloudManualSnapshot).toHaveBeenCalledWith(forms);
  });
});
