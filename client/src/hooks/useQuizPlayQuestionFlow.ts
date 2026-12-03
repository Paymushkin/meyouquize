import { expandTagCloudSubmitLines, resolveMultiMaxAnswers } from "@meyouquize/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GeoPollOption } from "../components/quiz/PlayerGeoPollAutocomplete";
import { socket } from "../socket";
import {
  isRoomMultiActiveFlow,
  isSubQuizAutoFlow,
  resolveQuizProgressForQuestion,
} from "../pages/quiz-play/resolveQuizProgressDisplay";
import type { QuizState } from "../pages/quiz-play/types";

type SubmitPayload = {
  quizId: string;
  questionId: string;
  optionIds?: string[];
  rankedOptionIds?: string[];
  tagAnswers?: string[];
};

type Params = {
  quiz: QuizState | null;
  submittedQuestionIds: string[];
  submittedAnswers: Record<string, string[]>;
  playerAnswersHydrated: boolean;
  /** false после disconnect до повторного quiz:joined */
  quizSessionReady?: boolean;
};

function tagCloudExpandedCount(lines: string[]): number {
  return expandTagCloudSubmitLines(lines.map((value) => value.trim()).filter(Boolean)).length;
}

export function useQuizPlayQuestionFlow(params: Params) {
  const {
    quiz,
    submittedQuestionIds,
    submittedAnswers,
    playerAnswersHydrated,
    quizSessionReady = true,
  } = params;
  const [selected, setSelected] = useState<string[]>([]);
  const [rankOrder, setRankOrder] = useState<string[]>([]);
  const [tagAnswers, setTagAnswers] = useState<string[]>([""]);
  const [geoAnswer, setGeoAnswer] = useState<GeoPollOption | null>(null);
  const [dismissedQuestionId, setDismissedQuestionId] = useState<string | null>(null);
  const activeQuestionIdRef = useRef<string | null>(null);
  const activeQuestionTypeRef = useRef<
    "single" | "multi" | "tag_cloud" | "ranking" | "temperature" | "fact" | null
  >(null);
  const selectedRef = useRef<string[]>([]);
  const rankOrderRef = useRef<string[]>([]);
  const tagAnswersRef = useRef<string[]>([""]);
  const geoAnswerRef = useRef<GeoPollOption | null>(null);
  const pendingSubmitPayloadRef = useRef<SubmitPayload | null>(null);
  /** Sync-guard против двойного тапа до ре-рендера canSubmit. */
  const submitInFlightRef = useRef<string | null>(null);
  const [submitInFlightQuestionId, setSubmitInFlightQuestionId] = useState<string | null>(null);
  const submittedQuestionIdsRef = useRef(submittedQuestionIds);
  submittedQuestionIdsRef.current = submittedQuestionIds;

  const nonQuizActiveQuestion = useMemo(() => {
    if (!quiz) return null;
    const activeList = Array.isArray(quiz.activeQuestions)
      ? quiz.activeQuestions
      : quiz.activeQuestion
        ? [quiz.activeQuestion]
        : [];
    if (activeList.length === 0) return null;
    const queueFlow =
      !quiz.quizProgress ||
      isSubQuizAutoFlow(quiz.quizProgress) ||
      isRoomMultiActiveFlow(quiz.quizProgress, activeList.length);
    if (queueFlow) {
      return activeList.find((q) => !submittedQuestionIds.includes(q.id)) ?? null;
    }
    return quiz.activeQuestion ?? null;
  }, [quiz, submittedQuestionIds]);

  useEffect(() => {
    activeQuestionIdRef.current = nonQuizActiveQuestion?.id ?? null;
    activeQuestionTypeRef.current = nonQuizActiveQuestion?.type ?? null;
  }, [nonQuizActiveQuestion]);

  useEffect(() => {
    if (!nonQuizActiveQuestion) {
      setSelected([]);
      setRankOrder([]);
      setTagAnswers([""]);
      setGeoAnswer(null);
      return;
    }
    setSelected([]);
    setTagAnswers([""]);
    setGeoAnswer(null);
    if (nonQuizActiveQuestion.type === "ranking") {
      setRankOrder(nonQuizActiveQuestion.options.map((o) => o.id));
      return;
    }
    setRankOrder([]);
  }, [nonQuizActiveQuestion?.id]);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    rankOrderRef.current = rankOrder;
  }, [rankOrder]);

  useEffect(() => {
    tagAnswersRef.current = tagAnswers;
  }, [tagAnswers]);

  useEffect(() => {
    geoAnswerRef.current = geoAnswer;
  }, [geoAnswer]);

  useEffect(() => {
    const q = nonQuizActiveQuestion;
    if (!q || q.type !== "ranking") {
      setRankOrder([]);
      return;
    }
    setRankOrder(q.options.map((o) => o.id));
  }, [nonQuizActiveQuestion]);

  const canSubmit = useMemo(() => {
    if (!quiz || !nonQuizActiveQuestion || !quizSessionReady) return false;
    const questionId = nonQuizActiveQuestion.id;
    const alreadySubmitted = submittedQuestionIds.includes(questionId);
    const inFlight = submitInFlightQuestionId === questionId;
    if (alreadySubmitted || inFlight) return false;
    if (nonQuizActiveQuestion.geoPollDictionary) {
      return Boolean(geoAnswer?.key) && !nonQuizActiveQuestion.isClosed;
    }
    if (nonQuizActiveQuestion.type === "tag_cloud") {
      const filled = tagAnswers.map((value) => value.trim()).filter(Boolean);
      const maxAnswers = Math.max(1, nonQuizActiveQuestion.maxAnswers ?? 1);
      const expandedCount = tagCloudExpandedCount(filled);
      return expandedCount > 0 && expandedCount <= maxAnswers && !nonQuizActiveQuestion.isClosed;
    }
    if (nonQuizActiveQuestion.type === "ranking") {
      const n = nonQuizActiveQuestion.options.length;
      const setOk = new Set(rankOrder);
      return (
        n > 0 &&
        rankOrder.length === n &&
        rankOrder.every((id) => setOk.has(id)) &&
        setOk.size === n &&
        !nonQuizActiveQuestion.isClosed
      );
    }
    return selected.length > 0 && !nonQuizActiveQuestion.isClosed;
  }, [
    quiz,
    nonQuizActiveQuestion,
    selected,
    rankOrder,
    submittedQuestionIds,
    submitInFlightQuestionId,
    tagAnswers,
    geoAnswer,
    quizSessionReady,
  ]);

  const beginSubmitInFlight = useCallback((questionId: string) => {
    submitInFlightRef.current = questionId;
    setSubmitInFlightQuestionId(questionId);
  }, []);

  const clearSubmitInFlight = useCallback((questionId?: string) => {
    if (questionId && submitInFlightRef.current && submitInFlightRef.current !== questionId) {
      return;
    }
    submitInFlightRef.current = null;
    setSubmitInFlightQuestionId(null);
  }, []);

  const emitSubmit = useCallback(
    (payload: SubmitPayload) => {
      if (submitInFlightRef.current === payload.questionId) return;
      beginSubmitInFlight(payload.questionId);
      pendingSubmitPayloadRef.current = payload;
      socket.emit("answer:submit", payload);
    },
    [beginSubmitInFlight],
  );

  const submit = useCallback(() => {
    if (!quiz || !nonQuizActiveQuestion || !canSubmit || !quizSessionReady) return;
    if (nonQuizActiveQuestion.geoPollDictionary) {
      if (!geoAnswer?.key) return;
      emitSubmit({
        quizId: quiz.id,
        questionId: nonQuizActiveQuestion.id,
        tagAnswers: [geoAnswer.key],
      });
      return;
    }
    if (nonQuizActiveQuestion.type === "tag_cloud") {
      const expanded = expandTagCloudSubmitLines(
        tagAnswers.map((value) => value.trim()).filter(Boolean),
      );
      const maxAnswers = Math.max(1, nonQuizActiveQuestion.maxAnswers ?? 1);
      if (expanded.length === 0 || expanded.length > maxAnswers) return;
      emitSubmit({
        quizId: quiz.id,
        questionId: nonQuizActiveQuestion.id,
        tagAnswers: expanded,
      });
      return;
    }
    if (nonQuizActiveQuestion.type === "ranking") {
      emitSubmit({
        quizId: quiz.id,
        questionId: nonQuizActiveQuestion.id,
        rankedOptionIds: rankOrder,
      });
      return;
    }
    emitSubmit({
      quizId: quiz.id,
      questionId: nonQuizActiveQuestion.id,
      optionIds: selected,
    });
  }, [
    quiz,
    nonQuizActiveQuestion,
    canSubmit,
    tagAnswers,
    geoAnswer,
    rankOrder,
    selected,
    quizSessionReady,
    emitSubmit,
  ]);

  const onQuestionSubmitted = useCallback(
    (questionId: string) => {
      setDismissedQuestionId(questionId);
      clearSubmitInFlight(questionId);
      if (pendingSubmitPayloadRef.current?.questionId === questionId) {
        pendingSubmitPayloadRef.current = null;
      }
    },
    [clearSubmitInFlight],
  );

  const onQuizJoined = useCallback(() => {
    const payload = pendingSubmitPayloadRef.current;
    if (!payload) return;
    if (submittedQuestionIdsRef.current.includes(payload.questionId)) {
      pendingSubmitPayloadRef.current = null;
      clearSubmitInFlight(payload.questionId);
      return;
    }
    // После reconnect: один повтор, если submit ещё не подтверждён.
    submitInFlightRef.current = null;
    beginSubmitInFlight(payload.questionId);
    socket.emit("answer:submit", payload);
  }, [beginSubmitInFlight, clearSubmitInFlight]);

  const toggleOption = useCallback(
    (id: string) => {
      if (!nonQuizActiveQuestion) return;
      if (
        nonQuizActiveQuestion.type === "single" ||
        nonQuizActiveQuestion.type === "temperature" ||
        nonQuizActiveQuestion.type === "fact"
      ) {
        setSelected((prev) => (prev.includes(id) ? [] : [id]));
        return;
      }
      if (nonQuizActiveQuestion.type === "multi") {
        const maxAnswers = resolveMultiMaxAnswers(
          nonQuizActiveQuestion.maxAnswers,
          nonQuizActiveQuestion.options.length,
        );
        setSelected((prev) => {
          if (prev.includes(id)) return prev.filter((v) => v !== id);
          if (prev.length >= maxAnswers) return prev;
          return [...prev, id];
        });
        return;
      }
      setSelected((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]));
    },
    [nonQuizActiveQuestion],
  );

  const moveRankOption = useCallback((id: string, direction: -1 | 1) => {
    setRankOrder((prev) => {
      const i = prev.indexOf(id);
      if (i < 0) return prev;
      const j = i + direction;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      const tmp = next[i];
      next[i] = next[j]!;
      next[j] = tmp!;
      return next;
    });
  }, []);

  const closeQuestionPopup = useCallback(() => {
    const activeQuestionId = nonQuizActiveQuestion?.id;
    if (!activeQuestionId) return;
    setDismissedQuestionId(activeQuestionId);
  }, [nonQuizActiveQuestion?.id]);

  useEffect(() => {
    const activeQuestionId = nonQuizActiveQuestion?.id;
    if (!activeQuestionId) {
      setDismissedQuestionId(null);
      return;
    }
    if (dismissedQuestionId && dismissedQuestionId !== activeQuestionId) {
      setDismissedQuestionId(null);
    }
  }, [nonQuizActiveQuestion?.id, dismissedQuestionId]);

  const resetQuestionFlow = useCallback(() => {
    setSelected([]);
    setRankOrder([]);
    setTagAnswers([""]);
    setGeoAnswer(null);
    setDismissedQuestionId(null);
    pendingSubmitPayloadRef.current = null;
    submitInFlightRef.current = null;
    setSubmitInFlightQuestionId(null);
  }, []);

  const answeredCurrentQuestion =
    !!nonQuizActiveQuestion?.id && submittedQuestionIds.includes(nonQuizActiveQuestion.id);
  const shouldHideAnsweredPopup = answeredCurrentQuestion;
  const shouldHideAnsweredUntilHydrated = !playerAnswersHydrated;
  const shouldHideDismissedPopup =
    !!nonQuizActiveQuestion?.id && dismissedQuestionId === nonQuizActiveQuestion.id;
  const displayedSelected =
    nonQuizActiveQuestion?.id && submittedAnswers[nonQuizActiveQuestion.id]
      ? submittedAnswers[nonQuizActiveQuestion.id]
      : nonQuizActiveQuestion?.type === "ranking"
        ? rankOrder
        : selected;

  const displayedQuizProgress = useMemo(() => {
    if (!quiz?.quizProgress || !nonQuizActiveQuestion?.id) return quiz?.quizProgress ?? null;
    const resolved = resolveQuizProgressForQuestion(
      quiz.quizProgress,
      nonQuizActiveQuestion.id,
      quiz.activeQuestion,
    );
    if (!resolved) return null;
    return resolved;
  }, [quiz?.quizProgress, quiz?.activeQuestion, quiz?.activeQuestions, nonQuizActiveQuestion?.id]);

  return {
    nonQuizActiveQuestion,
    selected,
    setSelected,
    rankOrder,
    setRankOrder,
    tagAnswers,
    setTagAnswers,
    geoAnswer,
    setGeoAnswer,
    activeQuestionIdRef,
    activeQuestionTypeRef,
    selectedRef,
    rankOrderRef,
    tagAnswersRef,
    pendingSubmitPayloadRef,
    canSubmit,
    toggleOption,
    moveRankOption,
    submit,
    onQuestionSubmitted,
    clearSubmitInFlight,
    onQuizJoined,
    closeQuestionPopup,
    resetQuestionFlow,
    answeredCurrentQuestion,
    shouldHideAnsweredPopup,
    shouldHideAnsweredUntilHydrated,
    shouldHideDismissedPopup,
    displayedSelected,
    displayedQuizProgress,
  };
}
