// @vitest-environment jsdom

import { renderHook, act } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  TAG_CLOUD_MANUAL_DEBOUNCE_MS,
  TAG_CLOUD_MANUAL_MAX_WAIT_MS,
  useAdminEventApi,
} from "./useAdminEventApi";

vi.mock("../config", () => ({ API_BASE: "http://test.local" }));

const { mockSocket } = vi.hoisted(() => ({
  mockSocket: { emit: vi.fn() },
}));

vi.mock("../socket", () => ({ socket: mockSocket }));

function makeParams() {
  return {
    eventName: "demo-room",
    lastSavedSnapshotRef: { current: "" },
    setIsAuth: vi.fn(),
    setRoom: vi.fn(),
    setQuizId: vi.fn(),
    setQuestionId: vi.fn(),
    setSubQuizSheets: vi.fn(),
    setQuestionForms: vi.fn(),
    setSelectedQuestionIndex: vi.fn(),
    setMessage: vi.fn(),
  };
}

function manualWithDelta(count: number) {
  return {
    q1: {
      hiddenTagTexts: [],
      injectedTagWords: [],
      tagCountOverrides: [],
      optionVoteCountOverrides: [{ text: "o1", count, mode: "delta" as const }],
    },
  };
}

function tagCloudManualPatchCalls(fetchMock: ReturnType<typeof vi.spyOn>) {
  return fetchMock.mock.calls.filter(
    ([url, init]) =>
      typeof url === "string" &&
      url.includes("/tag-cloud-manual") &&
      (init as RequestInit | undefined)?.method === "PATCH",
  );
}

describe("useAdminEventApi", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockSocket.emit.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("checkSession sets auth flag from /api/admin/me", async () => {
    const params = makeParams();
    vi.spyOn(global, "fetch").mockResolvedValueOnce({ ok: true } as Response);

    const { result } = renderHook(() => useAdminEventApi(params));
    await act(async () => {
      await result.current.checkSession();
    });

    expect(params.setIsAuth).toHaveBeenCalledWith(true);
    expect(result.current.authChecked).toBe(true);
  });

  it("loadRoom hydrates admin state from API response", async () => {
    const params = makeParams();
    const room = {
      id: "room-id",
      slug: "demo-room",
      title: "Demo",
      subQuizzes: [{ id: "sq1", title: "Block", questionFlowMode: "MANUAL", sortOrder: 0 }],
      questions: [
        {
          id: "q1",
          text: "Q1",
          type: "SINGLE",
          order: 0,
          subQuizId: "sq1",
          options: [],
        },
      ],
    };
    vi.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => room,
    } as Response);

    const { result } = renderHook(() => useAdminEventApi(params));
    await act(async () => {
      await result.current.loadRoom();
    });

    expect(params.setRoom).toHaveBeenCalledWith(room);
    expect(params.setQuizId).toHaveBeenCalledWith("room-id");
    expect(params.setSubQuizSheets).toHaveBeenCalled();
    expect(params.setQuestionForms).toHaveBeenCalled();
  });

  it("does not PATCH tag-cloud-manual before trailing debounce elapses", async () => {
    vi.useFakeTimers();
    const params = makeParams();
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ id: "room-id" }),
    } as Response);

    const { result } = renderHook(() => useAdminEventApi(params));

    await act(async () => {
      void result.current.persistTagCloudManual(manualWithDelta(1));
      await vi.advanceTimersByTimeAsync(TAG_CLOUD_MANUAL_DEBOUNCE_MS - 1);
    });

    expect(tagCloudManualPatchCalls(fetchMock)).toHaveLength(0);
  });

  it("flushes tag-cloud-manual after trailing debounce pause", async () => {
    vi.useFakeTimers();
    const params = makeParams();
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ id: "room-id" }),
    } as Response);

    const { result } = renderHook(() => useAdminEventApi(params));

    await act(async () => {
      void result.current.persistTagCloudManual(manualWithDelta(3));
      await vi.advanceTimersByTimeAsync(TAG_CLOUD_MANUAL_DEBOUNCE_MS);
    });

    expect(tagCloudManualPatchCalls(fetchMock)).toHaveLength(1);
    const body = JSON.parse(
      String((tagCloudManualPatchCalls(fetchMock)[0]?.[1] as RequestInit).body),
    );
    expect(body.tagCloudManualByQuestionId.q1.optionVoteCountOverrides[0].count).toBe(3);
  });

  it("flushes tag-cloud-manual at least every max-wait while edits keep resetting debounce", async () => {
    vi.useFakeTimers();
    const params = makeParams();
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ id: "room-id" }),
    } as Response);

    const { result } = renderHook(() => useAdminEventApi(params));

    await act(async () => {
      void result.current.persistTagCloudManual(manualWithDelta(1));
      const step = Math.max(50, Math.floor(TAG_CLOUD_MANUAL_DEBOUNCE_MS / 2));
      const steps = Math.ceil(TAG_CLOUD_MANUAL_MAX_WAIT_MS / step) + 1;
      for (let i = 0; i < steps; i += 1) {
        await vi.advanceTimersByTimeAsync(step);
        void result.current.persistTagCloudManual(manualWithDelta(i + 2));
      }
    });

    expect(tagCloudManualPatchCalls(fetchMock).length).toBeGreaterThanOrEqual(1);
  });
});
