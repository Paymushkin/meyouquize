import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useParams } from "react-router-dom";
import { Alert, Box, Button, Container, Snackbar, Stack } from "@mui/material";
import { resolveClientAssetUrl } from "../utils/resolveClientAssetUrl";
import { AdminLoginForm } from "../components/AdminLoginForm";
import { API_BASE } from "../config";
import {
  buildPlayerJoinUrl,
  buildProjectorScreenUrl,
  buildSpeakerModeratorUrl,
} from "../publicAppOrigin";
import { useAdminPlayerTiles } from "../features/admin/useAdminPlayerTiles";
import { useAdminEventBootstrap } from "../features/admin/useAdminEventBootstrap";
import { useAdminFeedbackCatalog } from "../features/admin/useAdminFeedbackCatalog";
import { useEventParticipantNicknames } from "../features/admin/useEventParticipantNicknames";
import { useAdminSpeakerQuestions } from "../features/admin/useAdminSpeakerQuestions";
import { useAdminFontLibrary } from "../features/admin/useAdminFontLibrary";
import {
  useAdminRandomizer,
  type AdminSetPublicResultsView,
} from "../features/admin/useAdminRandomizer";
import { useAdminPhotoWall } from "../features/admin/useAdminPhotoWall";
import { useAdminProjectorTimeline } from "../features/admin/useAdminProjectorTimeline";
import { useAdminVideoWall } from "../features/admin/useAdminVideoWall";
import { useAdminReport } from "../features/admin/useAdminReport";
import { useAdminReactions } from "../features/admin/useAdminReactions";
import { useAdminBrandingVisual } from "../features/admin/useAdminBrandingVisual";
import { applyEventThemeSelection } from "../features/branding/applyEventThemeSelection";
import type { EventThemeSelection } from "../components/admin/branding/EventThemeApplySection";
import { useEventThemeCatalog } from "../features/branding/useEventThemeCatalog";
import { useAdminQuestionEditor } from "../features/admin/useAdminQuestionEditor";
import { buildAdminQuestionsSectionSharedBindings } from "../features/admin/adminQuestionsSectionSharedBindings";
import { AdminEventSectionRouter } from "./adminEvent/AdminEventSectionRouter";
import { AdminEventQuestionOverlays } from "./adminEvent/AdminEventQuestionOverlays";
import { AdminEventStatusBar } from "./adminEvent/AdminEventStatusBar";
import { AdminEventNavSidebar } from "./adminEvent/AdminEventNavSidebar";
import { getCurrentPublicScreenText } from "./adminEvent/adminEventScreenLabel";
import type { PublicViewMode, PublicViewSetPatch } from "../publicViewContract";
import {
  normalizePublicViewState,
  type PublicBanner,
  type PublicViewPayload,
} from "../publicViewContract";
import {
  buildCloudManualFromQuestions,
  applyCloudManualToQuestions,
  readCloudManualFromPublicView,
} from "../features/tagCloudAdmin";
import {
  buildPhotoWallAlbumPhotos,
  photoWallCollagePhotoIndices,
  resolveVideoWallTileCoverUrl,
} from "@meyouquize/shared";
import { useAdminEventSocket } from "../hooks/useAdminEventSocket";
import { useAdminEventApi } from "../hooks/useAdminEventApi";
import { useAdminBrandingProps } from "../hooks/useAdminBrandingProps";
import { RouteLoadingFallback } from "../components/RouteLoadingFallback";
import { useBodyBrandBackground } from "../hooks/useBodyBrandBackground";
import { buildBrandFontFacesForFamily, useBrandFont } from "../hooks/useBrandFont";
import { usePublicViewEmitter } from "../hooks/usePublicViewEmitter";
import { recordServerPublicView } from "../features/publicView/publicViewEmitCoordination";
import { useSpeakerQuestionsAdminActions } from "../hooks/useSpeakerQuestionsAdminActions";
import { shouldFallbackProjectorToTitleAfterSpeakerOff } from "../features/speakerQuestionsAdmin/speakerOnScreenProjectorFallback";
import {
  acknowledgeSpeakerQuestionIds,
  shouldShowSpeakersNavBadge,
  syncKnownSpeakerQuestionIds,
} from "../features/speakerQuestions/adminSpeakerNavBadge";
import { useAdminColorMode } from "../theme/AdminColorModeProvider";
import { socket } from "../socket";
import {
  buildQuestionIndexMapForSubQuiz,
  computeFirstIncompleteSubQuizId,
  type AdminEventRoom,
  type QuestionForm,
  type SubQuizSheet,
} from "../admin/adminEventForm";
import {
  type LeaderboardItem,
  type LeaderboardSort,
  type QuestionResult,
  type SubQuizLeaderboardPayload,
} from "../admin/adminEventTypes";
import { parseApiErrorMessage } from "../utils/apiError";
import { patchQuestionsFromPublicView } from "../features/publicView/patchQuestionFromPublicView";
import { DEFAULT_TEMPERATURE_OPTION_WEIGHTS } from "@meyouquize/shared";

import {
  type AdminSection,
  type RoomQuestionsTab,
  readAdminUiPersistence,
  writeAdminUiQuestionsTab,
  writeAdminUiResultsSubQuizId,
  writeAdminUiSection,
} from "../features/admin/adminUiPersistence";
const ADMIN_BANNER_AUTO_HIDE_MS = 2000;
const RESULTS_UI_STORAGE_PREFIX = "mq_admin_results_ui_";
const EXPANDED_SUBQUIZ_STORAGE_PREFIX = "mq_admin_expanded_subquiz_";
const ADMIN_BODY_BG_FALLBACK_DARK = "#121212";
const ADMIN_BODY_BG_FALLBACK_LIGHT = "#f4f5f7";

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.trunc(value)));
}

function isSupportedPublicMode(mode: unknown): mode is PublicViewMode {
  return (
    mode === "title" ||
    mode === "question" ||
    mode === "leaderboard" ||
    mode === "speaker_questions" ||
    mode === "reactions" ||
    mode === "randomizer" ||
    mode === "photo_wall" ||
    mode === "video_wall" ||
    mode === "report" ||
    mode === "debate_compare" ||
    mode === "debate_series" ||
    mode === "networking_profiles" ||
    mode === "networking_stats" ||
    mode === "networking_incomplete" ||
    mode === "join_qr"
  );
}

function getPublicBanners(value: unknown): PublicBanner[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): PublicBanner[] => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    if (typeof row.id !== "string" || typeof row.linkUrl !== "string") return [];
    const visualStyle = row.visualStyle === "tile" ? ("tile" as const) : ("image" as const);
    const backgroundUrl = typeof row.backgroundUrl === "string" ? row.backgroundUrl : "";
    if (visualStyle === "image" && !backgroundUrl) return [];
    const text = typeof row.text === "string" ? row.text.trim() : "";
    if (visualStyle === "tile" && !text) return [];
    const size: PublicBanner["size"] =
      visualStyle === "tile"
        ? "full"
        : row.size === "1x1"
          ? "1x1"
          : row.size === "full"
            ? "full"
            : "2x1";
    const hex6 = (v: unknown, fallback: string) =>
      typeof v === "string" && /^#([0-9a-fA-F]{6})$/.test(v) ? v : fallback;
    if (visualStyle === "tile") {
      return [
        {
          id: row.id,
          linkUrl: row.linkUrl,
          backgroundUrl: "",
          size,
          isVisible: Boolean(row.isVisible),
          visualStyle: "tile",
          text,
          backgroundColor: hex6(row.backgroundColor, "#1976d2"),
          textColor: hex6(row.textColor, "#ffffff"),
        },
      ];
    }
    return [
      {
        id: row.id,
        linkUrl: row.linkUrl,
        backgroundUrl,
        size,
        isVisible: Boolean(row.isVisible),
        visualStyle: "image",
      },
    ];
  });
}

export function AdminEventPage() {
  const { mode: adminColorMode } = useAdminColorMode();
  const { eventName = "" } = useParams();
  const resultsUiStorageKey = `${RESULTS_UI_STORAGE_PREFIX}${eventName}`;
  const expandedSubQuizStorageKey = `${EXPANDED_SUBQUIZ_STORAGE_PREFIX}${eventName}`;
  const [isAuth, setIsAuth] = useState(false);
  const [room, setRoom] = useState<AdminEventRoom | null>(null);
  const [quizId, setQuizId] = useState("");
  const [questionId, setQuestionId] = useState("");
  const [subQuizSheets, setSubQuizSheets] = useState<SubQuizSheet[]>([]);
  const subQuizzesForReport = useMemo(
    () =>
      subQuizSheets.map((s) => ({
        id: s.id,
        title: s.title.trim() || "Без названия",
      })),
    [subQuizSheets],
  );
  const [roomQuestionsTab, setRoomQuestionsTab] = useState<RoomQuestionsTab>(
    () => readAdminUiPersistence(eventName).questionsTab,
  );
  const [expandedSubQuizId, setExpandedSubQuizId] = useState<string | false>(false);
  const [questionForms, setQuestionForms] = useState<QuestionForm[]>([]);
  const [selectedQuestionIndex, setSelectedQuestionIndex] = useState(0);
  const [leaderboardsBySubQuiz, setLeaderboardsBySubQuiz] = useState<SubQuizLeaderboardPayload[]>(
    [],
  );
  const [resultsSubQuizId, setResultsSubQuizId] = useState<string>(
    () => readAdminUiPersistence(eventName).resultsSubQuizId,
  );
  const [confirmResetDemoOpen, setConfirmResetDemoOpen] = useState(false);
  const [voteListManageMode, setVoteListManageMode] = useState(false);
  const [questionResults, setQuestionResults] = useState<QuestionResult[]>([]);
  const [, setLeaderboard] = useState<LeaderboardItem[]>([]);
  const [leaderboardSort, setLeaderboardSort] = useState<LeaderboardSort>(() => {
    if (typeof window === "undefined") return "place_asc";
    try {
      const raw = window.localStorage.getItem(resultsUiStorageKey);
      if (!raw) return "place_asc";
      const parsed = JSON.parse(raw) as { leaderboardSort?: LeaderboardSort };
      return parsed.leaderboardSort ?? "place_asc";
    } catch {
      return "place_asc";
    }
  });
  const [activeSection, setActiveSection] = useState<AdminSection>(
    () => readAdminUiPersistence(eventName).section,
  );
  const participantNicknamesPollEnabled =
    isAuth && activeSection === "questions" && roomQuestionsTab === "randomizer";
  const { eventParticipantNicknames, refreshEventParticipantNicknames } =
    useEventParticipantNicknames(eventName, isAuth, participantNicknamesPollEnabled);
  const speakerReportIdsApplierRef = useRef<(ids: unknown) => void>(() => {});
  const setPublicResultsViewRef = useRef<AdminSetPublicResultsView>(() => {});
  const emitPublicViewPatchRef = useRef<(patch: PublicViewSetPatch) => void>(() => {});
  const emitBrandingPatchRef = useRef<(patch: PublicViewSetPatch) => void>(() => {});
  const playerTileBrandSettersRef = useRef({
    setSpeakerTileBackgroundColor: (_value: string) => {},
    setSpeakerTileTextColor: (_value: string) => {},
    setProgramTileBackgroundColor: (_value: string) => {},
    setProgramTileTextColor: (_value: string) => {},
  });
  const [publicViewMode, setPublicViewMode] = useState<PublicViewMode>(() => {
    if (typeof window === "undefined") return "title";
    try {
      const raw = window.localStorage.getItem(resultsUiStorageKey);
      if (!raw) return "title";
      const parsed = JSON.parse(raw) as { publicViewMode?: PublicViewMode };
      return parsed.publicViewMode === "leaderboard" ||
        parsed.publicViewMode === "speaker_questions" ||
        parsed.publicViewMode === "reactions" ||
        parsed.publicViewMode === "randomizer" ||
        parsed.publicViewMode === "photo_wall" ||
        parsed.publicViewMode === "video_wall"
        ? parsed.publicViewMode
        : "title";
    } catch {
      return "title";
    }
  });
  const [publicViewQuestionId, setPublicViewQuestionId] = useState<string | undefined>(undefined);
  const [publicDebateCompareQuestionId, setPublicDebateCompareQuestionId] = useState<
    string | undefined
  >(undefined);
  const [playerVisibleResultQuestionIds, setPlayerVisibleResultQuestionIds] = useState<string[]>(
    [],
  );
  const [playerVisibleDebateSeriesIds, setPlayerVisibleDebateSeriesIds] = useState<string[]>([]);
  const [debateSeriesShowRounds, setDebateSeriesShowRounds] = useState(false);
  const [questionRevealStage, setQuestionRevealStage] = useState<"options" | "results">("options");
  const [highlightedLeadersCount, setHighlightedLeadersCount] = useState(() => {
    if (typeof window === "undefined") return 3;
    try {
      const raw = window.localStorage.getItem(resultsUiStorageKey);
      if (!raw) return 3;
      const parsed = JSON.parse(raw) as { highlightedLeadersCount?: number };
      if (typeof parsed.highlightedLeadersCount !== "number") return 3;
      return Math.max(0, Math.min(100, Math.trunc(parsed.highlightedLeadersCount)));
    } catch {
      return 3;
    }
  });
  const [showFirstCorrectAnswerer, setShowFirstCorrectAnswerer] = useState(false);
  const [firstCorrectWinnersCount, setFirstCorrectWinnersCount] = useState(1);
  const [appliedEventThemeName, setAppliedEventThemeName] = useState<string | undefined>();
  const [appliedEventThemeKey, setAppliedEventThemeKey] = useState<string | undefined>();
  const branding = useAdminBrandingVisual({
    emitBrandingPatchRef,
    tileBrandSettersRef: playerTileBrandSettersRef,
  });
  const { availableFonts, setAvailableFonts, loadFontLibrary } = useAdminFontLibrary();
  const { customThemes, themesLoading, loadEventThemes } = useEventThemeCatalog();
  const [editableTitle, setEditableTitle] = useState("");
  const [message, setMessage] = useState("");
  const [onlineUsersCount, setOnlineUsersCount] = useState(0);
  const [adminSocketStatus, setAdminSocketStatus] = useState<
    "connected" | "connecting" | "disconnected"
  >(() => (socket.connected ? "connected" : "disconnected"));
  const lastSavedSnapshotRef = useRef("");
  const syncedSubQuizIdsKeyRef = useRef("");
  const questionFormsRef = useRef<QuestionForm[]>([]);
  questionFormsRef.current = questionForms;
  /** Чтобы не вызывать removeItem(localStorage) на первом кадре, пока эффект не восстановил раскрытие из LS. */
  const isFirstExpandedPersistEffect = useRef(true);

  useBodyBrandBackground({
    backgroundColor:
      branding.brandBodyBackgroundColor?.trim() ||
      (adminColorMode === "light" ? ADMIN_BODY_BG_FALLBACK_LIGHT : ADMIN_BODY_BG_FALLBACK_DARK),
    clearRootBackground: true,
    resetOverflowX: true,
  });

  const brandFontFaces = useMemo(
    () =>
      buildBrandFontFacesForFamily(
        branding.brandFontFamily,
        branding.brandFontUrls,
        availableFonts,
      ),
    [availableFonts, branding.brandFontFamily, branding.brandFontUrls],
  );
  useBrandFont(
    branding.brandFontFamily,
    branding.brandFontUrl,
    branding.brandFontUrls,
    brandFontFaces,
  );

  const {
    authChecked,
    adminLogin,
    roomLoading,
    roomLoadError,
    checkSession,
    loadRoom,
    persistQuestions,
    persistTagCloudManual,
    lastPersistQuestionsErrorRef,
    patchQuestionProjectorSettings,
    patchQuestionAdminDone,
    saveQuizTitle: saveQuizTitleApi,
    saveSubQuizTitle: saveSubQuizTitleApi,
  } = useAdminEventApi({
    eventName,
    lastSavedSnapshotRef,
    setIsAuth,
    setRoom,
    setQuizId,
    setQuestionId,
    setSubQuizSheets,
    setQuestionForms,
    setSelectedQuestionIndex,
    setMessage,
  });

  const speakerQuestions = useAdminSpeakerQuestions((patch) =>
    emitPublicViewPatchRef.current(patch),
  );
  speakerReportIdsApplierRef.current = speakerQuestions.applyReportSpeakerQuestionIds;

  const adminReport = useAdminReport({
    quizId,
    onSpeakerQuestionIdsFromView: (ids) => speakerReportIdsApplierRef.current(ids),
  });

  const feedbackCatalog = useAdminFeedbackCatalog({
    eventName,
    isAuth,
    setAvailableFeedbackForms: adminReport.setAvailableFeedbackForms,
    setReportFeedbackFormIds: adminReport.setReportFeedbackFormIds,
    emitPublicViewPatch: (patch) => emitPublicViewPatchRef.current(patch),
  });

  const randomizer = useAdminRandomizer({
    emitPublicViewPatch: (patch) => emitPublicViewPatchRef.current(patch),
    setPublicResultsView: (mode, questionId, patch) =>
      setPublicResultsViewRef.current(mode, questionId, patch),
    setMessage,
    eventParticipantNicknames,
  });

  const photoWall = useAdminPhotoWall({
    emitPublicViewPatch: (patch) => emitPublicViewPatchRef.current(patch),
  });

  const projectorTimeline = useAdminProjectorTimeline(quizId);

  const videoWall = useAdminVideoWall({
    emitPublicViewPatch: (patch) => emitPublicViewPatchRef.current(patch),
    setPublicResultsView: (mode, questionId, patch) =>
      setPublicResultsViewRef.current(mode, questionId, patch),
  });

  const photoWallCollageSrcs = useMemo(() => {
    const photos = buildPhotoWallAlbumPhotos({
      baseUrl: photoWall.baseUrl,
      count: photoWall.imageCount,
      ext: photoWall.imageExt,
    });
    return photoWallCollagePhotoIndices(photos.length).map((index) => photos[index]!.src);
  }, [photoWall.baseUrl, photoWall.imageCount, photoWall.imageExt]);

  const videoWallTileCoverUrl = useMemo(
    () =>
      resolveVideoWallTileCoverUrl(
        videoWall.tileCoverUrl,
        videoWall.horizontalPosterUrl,
        videoWall.verticalPosterUrl,
      ),
    [videoWall.tileCoverUrl, videoWall.horizontalPosterUrl, videoWall.verticalPosterUrl],
  );

  const adminReactions = useAdminReactions({
    eventName,
    quizId,
    roomPublicView: room?.publicView,
    publicViewMode,
    emitPublicViewPatch: (patch) => emitPublicViewPatchRef.current(patch),
    setPublicResultsView: (mode, questionId, patch) =>
      setPublicResultsViewRef.current(mode, questionId, patch),
    setMessage,
  });

  const playerTiles = useAdminPlayerTiles({
    quizId,
    emitPublicViewPatch: (patch) => emitPublicViewPatchRef.current(patch),
    setMessage,
    setSpeakerQuestionsEnabled: speakerQuestions.setEnabled,
    subQuizzesForReport: subQuizzesForReport,
  });

  const applyPublicViewReportRandomizerRef = useRef<(payload: PublicViewPayload) => void>(() => {});
  const onPublicViewSocketExtrasRef = useRef<(payload: PublicViewPayload) => void>(() => {});
  applyPublicViewReportRandomizerRef.current = (payload) => {
    randomizer.applyFromPublicView(payload);
    photoWall.applyFromPublicView(payload);
    videoWall.applyFromPublicView(payload);
    adminReport.applyFromPublicView(payload);
  };
  onPublicViewSocketExtrasRef.current = (payload) => {
    adminReactions.applyFromPublicView(payload);
    projectorTimeline.applyFromPublicView(payload);
    playerTiles.applyBannerClickStatsFromPublicView(payload);
    applyPublicViewReportRandomizerRef.current(payload);
    const normalizedView = normalizePublicViewState(payload);
    const cloudManual = readCloudManualFromPublicView(normalizedView);
    setQuestionForms((prev) => applyCloudManualToQuestions(prev, cloudManual));
    speakerQuestions.applyScreenVisibilityFromPublicView(normalizedView);
  };

  const autoSaveQuestions = useCallback(async () => {
    await persistQuestions(questionForms, subQuizSheets);
  }, [persistQuestions, questionForms, subQuizSheets]);

  /** Синхронно до размонтирования диалога: иначе эффект персиста при `false` стирает LS, а отложенный setTimeout не успевает. */
  const pinExpandedSubQuiz = useCallback(
    (subQuizId: string) => {
      flushSync(() => {
        setExpandedSubQuizId(subQuizId);
      });
      try {
        window.localStorage.setItem(expandedSubQuizStorageKey, subQuizId);
      } catch {
        /* ignore */
      }
    },
    [expandedSubQuizStorageKey],
  );

  function saveQuizTitle() {
    void saveQuizTitleApi(editableTitle, room?.title, quizId);
  }

  const joinUrl = useMemo(() => {
    if (!room) return "";
    return buildPlayerJoinUrl(room.slug);
  }, [room]);

  const screenUrl = useMemo(() => {
    if (!room) return "";
    return buildProjectorScreenUrl(room.slug);
  }, [room]);

  const votesIndexMap = useMemo(
    () => buildQuestionIndexMapForSubQuiz(questionForms, null),
    [questionForms],
  );

  const activeVoteIndices = useMemo(
    () => votesIndexMap.filter((i) => !questionForms[i]?.adminDone),
    [votesIndexMap, questionForms],
  );
  const doneVoteIndices = useMemo(
    () => votesIndexMap.filter((i) => Boolean(questionForms[i]?.adminDone)),
    [votesIndexMap, questionForms],
  );
  const activeVotesSelectedListIndex = useMemo(() => {
    const si = activeVoteIndices.indexOf(selectedQuestionIndex);
    return si < 0 ? 0 : si;
  }, [activeVoteIndices, selectedQuestionIndex]);
  const doneVotesSelectedListIndex = useMemo(() => {
    const si = doneVoteIndices.indexOf(selectedQuestionIndex);
    return si < 0 ? 0 : si;
  }, [doneVoteIndices, selectedQuestionIndex]);
  const availableVoteQuestions = useMemo(
    () =>
      votesIndexMap
        .map((index) => questionForms[index])
        .filter((question): question is QuestionForm => Boolean(question?.id))
        .map((question) => ({
          id: question.id!,
          text: question.text.trim() || "Без названия",
        })),
    [questionForms, votesIndexMap],
  );
  const availableQuizQuestions = useMemo(() => {
    const titleById = new Map(
      subQuizSheets.map((sheet) => [sheet.id, sheet.title.trim() || "Без названия"] as const),
    );
    const grouped = new Map<
      string,
      { subQuizId: string; subQuizTitle: string; questions: Array<{ id: string; text: string }> }
    >();
    for (const question of questionForms) {
      if (!question.id || !question.subQuizId) continue;
      const key = question.subQuizId;
      const group = grouped.get(key) ?? {
        subQuizId: key,
        subQuizTitle: titleById.get(key) ?? "Без названия",
        questions: [],
      };
      group.questions.push({ id: question.id, text: question.text.trim() || "Без названия" });
      grouped.set(key, group);
    }
    return Array.from(grouped.values());
  }, [questionForms, subQuizSheets]);

  useEffect(() => {
    adminReport.setToggleContext({
      availableVoteQuestionIds: availableVoteQuestions.map((item) => item.id),
      availableQuizQuestions,
      availableFeedbackFormIds: adminReport.availableFeedbackForms.map((form) => form.id),
      reactionWidgetIds: adminReactions.widgets.map((widget) => widget.id),
      randomizerHistory: randomizer.history,
      randomizerCurrentWinners: randomizer.currentWinners,
    });
  }, [
    adminReport.setToggleContext,
    adminReport.availableFeedbackForms,
    availableQuizQuestions,
    availableVoteQuestions,
    randomizer.currentWinners,
    randomizer.history,
    adminReactions.widgets,
  ]);

  /** Только набор id подквизов (без порядка): после PUT порядок с сервера может отличаться — не сбрасываем раскрытие. */
  const subQuizIdsKey = useMemo(
    () =>
      [...subQuizSheets]
        .map((s) => s.id)
        .sort()
        .join(","),
    [subQuizSheets],
  );

  useEffect(() => {
    syncedSubQuizIdsKeyRef.current = "";
    isFirstExpandedPersistEffect.current = true;
  }, [eventName]);

  useEffect(() => {
    if (!subQuizIdsKey) {
      setExpandedSubQuizId(false);
      return;
    }
    if (subQuizIdsKey === syncedSubQuizIdsKeyRef.current) return;
    syncedSubQuizIdsKeyRef.current = subQuizIdsKey;

    const sheetIds = new Set(subQuizSheets.map((s) => s.id));
    let fromStorage: string | null = null;
    try {
      fromStorage =
        typeof window !== "undefined"
          ? window.localStorage.getItem(expandedSubQuizStorageKey)
          : null;
    } catch {
      fromStorage = null;
    }
    if (fromStorage && sheetIds.has(fromStorage)) {
      setExpandedSubQuizId(fromStorage);
      return;
    }

    setExpandedSubQuizId((prev) => {
      if (typeof prev === "string" && sheetIds.has(prev)) return prev;
      return computeFirstIncompleteSubQuizId(subQuizSheets, questionFormsRef.current);
    });
  }, [subQuizIdsKey, subQuizSheets, expandedSubQuizStorageKey]);

  useEffect(() => {
    if (typeof window === "undefined" || !eventName) return;
    if (isFirstExpandedPersistEffect.current) {
      isFirstExpandedPersistEffect.current = false;
      return;
    }
    try {
      if (expandedSubQuizId === false) {
        window.localStorage.removeItem(expandedSubQuizStorageKey);
      } else {
        window.localStorage.setItem(expandedSubQuizStorageKey, expandedSubQuizId);
      }
    } catch {
      /* ignore quota / private mode */
    }
  }, [eventName, expandedSubQuizId, expandedSubQuizStorageKey]);

  useEffect(() => {
    if (!eventName) return;
    const persisted = readAdminUiPersistence(eventName);
    setActiveSection(persisted.section);
    setRoomQuestionsTab(persisted.questionsTab);
    if (persisted.resultsSubQuizId) {
      setResultsSubQuizId(persisted.resultsSubQuizId);
    }
  }, [eventName]);

  useEffect(() => {
    if (!eventName) return;
    writeAdminUiSection(eventName, activeSection);
  }, [eventName, activeSection]);

  const knownSpeakerQuestionIdsRef = useRef<Set<string> | null>(null);
  const [speakersNavBadge, setSpeakersNavBadge] = useState(false);

  useEffect(() => {
    knownSpeakerQuestionIdsRef.current = null;
    setSpeakersNavBadge(false);
  }, [eventName]);

  useEffect(() => {
    const items = speakerQuestions.payload?.items;
    if (activeSection === "speakers") {
      // Админ смотрит актуальный Q&A — точка не нужна, текущий список «просмотрен».
      setSpeakersNavBadge(false);
      if (items) {
        knownSpeakerQuestionIdsRef.current = acknowledgeSpeakerQuestionIds(
          items.map((item) => item.id),
        );
      }
      return;
    }
    // Не фиксируем baseline по null-payload (иначе все id после первой загрузки станут «новыми»).
    if (!items) return;
    const nextIds = items.map((item) => item.id);
    const synced = syncKnownSpeakerQuestionIds(knownSpeakerQuestionIdsRef.current, nextIds);
    knownSpeakerQuestionIdsRef.current = synced.knownIds;
    if (shouldShowSpeakersNavBadge(synced.hasNew, activeSection)) {
      setSpeakersNavBadge(true);
    }
  }, [speakerQuestions.payload?.items, activeSection]);

  useEffect(() => {
    if (!eventName) return;
    writeAdminUiQuestionsTab(eventName, roomQuestionsTab);
  }, [eventName, roomQuestionsTab]);

  useEffect(() => {
    if (!eventName || !resultsSubQuizId) return;
    writeAdminUiResultsSubQuizId(eventName, resultsSubQuizId);
  }, [eventName, resultsSubQuizId]);

  useEffect(() => {
    setExpandedQuestionSettingsIndex(null);
  }, [roomQuestionsTab]);

  useEffect(() => {
    if (roomQuestionsTab === "quizzes") {
      setExpandedQuestionSettingsIndex(null);
    }
  }, [expandedSubQuizId, roomQuestionsTab]);

  useEffect(() => {
    if (leaderboardsBySubQuiz.length === 0) return;
    if (resultsSubQuizId && leaderboardsBySubQuiz.some((x) => x.subQuizId === resultsSubQuizId)) {
      return;
    }
    const persisted = readAdminUiPersistence(eventName).resultsSubQuizId;
    if (persisted && leaderboardsBySubQuiz.some((x) => x.subQuizId === persisted)) {
      setResultsSubQuizId(persisted);
      return;
    }
    setResultsSubQuizId(leaderboardsBySubQuiz[0]?.subQuizId ?? "");
  }, [leaderboardsBySubQuiz, eventName, resultsSubQuizId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const payload = {
      leaderboardSort,
      highlightedLeadersCount,
      publicViewMode:
        publicViewMode === "leaderboard" ||
        publicViewMode === "speaker_questions" ||
        publicViewMode === "reactions"
          ? publicViewMode
          : "title",
    };
    window.localStorage.setItem(resultsUiStorageKey, JSON.stringify(payload));
  }, [resultsUiStorageKey, leaderboardSort, highlightedLeadersCount, publicViewMode]);

  const setSpeakerTileBackgroundColorFromRef = useCallback((value: string) => {
    playerTileBrandSettersRef.current.setSpeakerTileBackgroundColor(value);
  }, []);
  const setSpeakerTileTextColorFromRef = useCallback((value: string) => {
    playerTileBrandSettersRef.current.setSpeakerTileTextColor(value);
  }, []);
  const setProgramTileBackgroundColorFromRef = useCallback((value: string) => {
    playerTileBrandSettersRef.current.setProgramTileBackgroundColor(value);
  }, []);
  const setProgramTileTextColorFromRef = useCallback((value: string) => {
    playerTileBrandSettersRef.current.setProgramTileTextColor(value);
  }, []);

  const { setupSocketListeners, clearSocketListeners } = useAdminEventSocket({
    eventName,
    setQuestionId,
    setMessage,
    setQuestionResults,
    setLeaderboard,
    setLeaderboardsBySubQuiz,
    setPublicViewMode,
    setPublicViewQuestionId,
    setPublicDebateCompareQuestionId,
    setQuestionRevealStage,
    setHighlightedLeadersCount,
    setQuestionForms,
    setProjectorBackground: branding.setProjectorBackground,
    setCloudQuestionColor: branding.setCloudQuestionColor,
    setCloudTagColors: branding.setCloudTagColors,
    setCloudTopTagColor: branding.setCloudTopTagColor,
    setCloudCorrectTagColor: branding.setCloudCorrectTagColor,
    setCloudDensity: branding.setCloudDensity,
    setCloudTagPadding: branding.setCloudTagPadding,
    setCloudSpiral: branding.setCloudSpiral,
    setCloudAnimationStrength: branding.setCloudAnimationStrength,
    setVoteQuestionTextColor: branding.setVoteQuestionTextColor,
    setVoteOptionTextColor: branding.setVoteOptionTextColor,
    setVoteOptionBorderColor: branding.setVoteOptionBorderColor,
    setVoteProgressTrackColor: branding.setVoteProgressTrackColor,
    setVoteProgressBarColor: branding.setVoteProgressBarColor,
    setGeoPollMarkerColor: branding.setGeoPollMarkerColor,
    setGeoPollRegionFillIdle: branding.setGeoPollRegionFillIdle,
    setGeoPollRegionFillVoted: branding.setGeoPollRegionFillVoted,
    setGeoPollRegionStrokeIdle: branding.setGeoPollRegionStrokeIdle,
    setGeoPollRegionStrokeVoted: branding.setGeoPollRegionStrokeVoted,
    setGeoPollRegionHeatScale: branding.setGeoPollRegionHeatScale,
    setGeoPollScreenBackground: branding.setGeoPollScreenBackground,
    setPlayerVoteOptionTextColor: branding.setPlayerVoteOptionTextColor,
    setPlayerVoteProgressTrackColor: branding.setPlayerVoteProgressTrackColor,
    setPlayerVoteProgressBarColor: branding.setPlayerVoteProgressBarColor,
    setNetworkingProfileBackgroundColor: branding.setNetworkingProfileBackgroundColor,
    setNetworkingProfileTextColor: branding.setNetworkingProfileTextColor,
    setNetworkingProjectorIconColor: branding.setNetworkingProjectorIconColor,
    setNetworkingNavIconColor: branding.setNetworkingNavIconColor,
    setProjectorJoinQrVisible: branding.setProjectorJoinQrVisible,
    setProjectorBrowserZoom: branding.setProjectorBrowserZoom,
    setProjectorContentMaxWidthPx: branding.setProjectorContentMaxWidthPx,
    setProjectorJoinQrOverlayVisible: branding.setProjectorJoinQrOverlayVisible,
    setProjectorJoinQrText: branding.setProjectorJoinQrText,
    setProjectorJoinQrTextColor: branding.setProjectorJoinQrTextColor,
    setProjectorJoinQrOverlaySizePx: branding.setProjectorJoinQrOverlaySizePx,
    setProjectorJoinQrOverlayInsetVerticalPx: branding.setProjectorJoinQrOverlayInsetVerticalPx,
    setProjectorJoinQrOverlayInsetHorizontalPx: branding.setProjectorJoinQrOverlayInsetHorizontalPx,
    setProjectorJoinQrOverlayCorner: branding.setProjectorJoinQrOverlayCorner,
    setBrandPrimaryColor: branding.setBrandPrimaryColor,
    setBrandAccentColor: branding.setBrandAccentColor,
    setBrandSurfaceColor: branding.setBrandSurfaceColor,
    setBrandTextColor: branding.setBrandTextColor,
    setBrandInputTextColor: branding.setBrandInputTextColor,
    setBrandFontFamily: branding.setBrandFontFamily,
    setBrandFontUrl: branding.setBrandFontUrl,
    setBrandFontUrls: branding.setBrandFontUrls,
    setProjectorQuestionFontFamily: branding.setProjectorQuestionFontFamily,
    setProjectorQuestionFontUrl: branding.setProjectorQuestionFontUrl,
    setProjectorQuestionFontUrls: branding.setProjectorQuestionFontUrls,
    setBrandLogoUrl: branding.setBrandLogoUrl,
    setBrandPlayerBackgroundImageUrl: branding.setBrandPlayerBackgroundImageUrl,
    setBrandPlayerBackgroundAnchor: branding.setBrandPlayerBackgroundAnchor,
    setBrandProjectorBackgroundImageUrl: branding.setBrandProjectorBackgroundImageUrl,
    setBrandProjectorBackgroundAnchor: branding.setBrandProjectorBackgroundAnchor,
    setBrandBodyBackgroundColor: branding.setBrandBodyBackgroundColor,
    setBrandTheme: branding.setBrandTheme,
    setAppliedEventThemeName,
    setAppliedEventThemeKey,
    setSpeakerTileBackgroundColor: setSpeakerTileBackgroundColorFromRef,
    setSpeakerTileTextColor: setSpeakerTileTextColorFromRef,
    setProgramTileBackgroundColor: setProgramTileBackgroundColorFromRef,
    setProgramTileTextColor: setProgramTileTextColorFromRef,
    setShowFirstCorrectAnswerer,
    setFirstCorrectWinnersCount,
    setSpeakerQuestionsPayload: speakerQuestions.setPayload,
    setReactionSession: adminReactions.setReactionSession,
    setOnlineUsersCount,
    onPublicViewExtrasRef: onPublicViewSocketExtrasRef,
  });

  const { emitPublicViewSet, emitPublicViewPatch, emitBrandingPatch } = usePublicViewEmitter({
    quizId,
    publicViewMode,
    publicViewQuestionId,
    questionRevealStage,
    highlightedLeadersCount,
    resultsLeaderboardSubQuizId: resultsSubQuizId,
    questionForms,
    projectorBackground: branding.projectorBackground,
    cloudQuestionColor: branding.cloudQuestionColor,
    cloudTagColors: branding.cloudTagColors,
    cloudTopTagColor: branding.cloudTopTagColor,
    cloudCorrectTagColor: branding.cloudCorrectTagColor,
    cloudDensity: branding.cloudDensity,
    cloudTagPadding: branding.cloudTagPadding,
    cloudSpiral: branding.cloudSpiral,
    cloudAnimationStrength: branding.cloudAnimationStrength,
    voteQuestionTextColor: branding.voteQuestionTextColor,
    voteOptionTextColor: branding.voteOptionTextColor,
    voteOptionBorderColor: branding.voteOptionBorderColor,
    voteProgressTrackColor: branding.voteProgressTrackColor,
    voteProgressBarColor: branding.voteProgressBarColor,
    geoPollMarkerColor: branding.geoPollMarkerColor,
    geoPollRegionFillIdle: branding.geoPollRegionFillIdle,
    geoPollRegionFillVoted: branding.geoPollRegionFillVoted,
    geoPollRegionStrokeIdle: branding.geoPollRegionStrokeIdle,
    geoPollRegionStrokeVoted: branding.geoPollRegionStrokeVoted,
    geoPollRegionHeatScale: branding.geoPollRegionHeatScale,
    geoPollScreenBackground: branding.geoPollScreenBackground,
    playerVoteOptionTextColor: branding.playerVoteOptionTextColor,
    playerVoteProgressTrackColor: branding.playerVoteProgressTrackColor,
    playerVoteProgressBarColor: branding.playerVoteProgressBarColor,
    networkingProfileBackgroundColor: branding.networkingProfileBackgroundColor,
    networkingProfileTextColor: branding.networkingProfileTextColor,
    networkingProjectorIconColor: branding.networkingProjectorIconColor,
    networkingNavIconColor: branding.networkingNavIconColor,
    projectorJoinQrVisible: branding.projectorJoinQrVisible,
    projectorBrowserZoom: branding.projectorBrowserZoom,
    projectorContentMaxWidthPx: branding.projectorContentMaxWidthPx,
    projectorJoinQrOverlayVisible: branding.projectorJoinQrOverlayVisible,
    projectorJoinQrText: branding.projectorJoinQrText,
    projectorJoinQrTextColor: branding.projectorJoinQrTextColor,
    projectorJoinQrOverlaySizePx: branding.projectorJoinQrOverlaySizePx,
    projectorJoinQrOverlayInsetVerticalPx: branding.projectorJoinQrOverlayInsetVerticalPx,
    projectorJoinQrOverlayInsetHorizontalPx: branding.projectorJoinQrOverlayInsetHorizontalPx,
    projectorJoinQrOverlayCorner: branding.projectorJoinQrOverlayCorner,
    showFirstCorrectAnswerer,
    firstCorrectWinnersCount,
    showEventTitleOnPlayer: playerTiles.showEventTitleOnPlayer,
    playerAutoJoinRandomNickname: playerTiles.playerAutoJoinRandomNickname,
    playerBanners: playerTiles.playerBanners,
    speakerTileText: playerTiles.speakerTileText,
    speakerTileBackgroundColor: playerTiles.speakerTileBackgroundColor,
    speakerTileTextColor: playerTiles.speakerTileTextColor,
    speakerTileVisible: playerTiles.speakerTileVisible,
    speakerQuestionsEnabled: speakerQuestions.enabled,
    programTileText: playerTiles.programTileText,
    programTileBackgroundColor: playerTiles.programTileBackgroundColor,
    programTileTextColor: playerTiles.programTileTextColor,
    programTileLinkUrl: playerTiles.programTileLinkUrl,
    programTileVisible: playerTiles.programTileVisible,
    playerQuizResultsTileVisible: playerTiles.playerQuizResultsTileVisible,
    playerQuizResultsTileText: playerTiles.playerQuizResultsTileText,
    playerQuizResultsTileBackgroundColor: playerTiles.playerQuizResultsTileBackgroundColor,
    playerQuizResultsTileTextColor: playerTiles.playerQuizResultsTileTextColor,
    playerQuizResultsSubQuizId: playerTiles.playerQuizResultsSubQuizId,
    playerQuizResultsSubQuizIds: playerTiles.playerQuizResultsSubQuizIds,
    playerVisibleResultQuestionIds,
    playerVisibleDebateSeriesIds,
    debateSeriesShowRounds,
    playerTilesOrder: playerTiles.playerTilesOrder,
    playerTilesGridColumns: playerTiles.playerTilesGridColumns,
    reactionsOverlayText: adminReactions.overlayText,
    reactionsWidgets: adminReactions.widgets,
    randomizerMode: randomizer.mode,
    randomizerListMode: randomizer.listMode,
    randomizerTitle: randomizer.title,
    randomizerNamesText: randomizer.namesText,
    randomizerMinNumber: randomizer.minNumber,
    randomizerMaxNumber: randomizer.maxNumber,
    randomizerWinnersCount: randomizer.winnersCount,
    randomizerExcludeWinners: randomizer.excludeWinners,
    randomizerSelectedWinners: randomizer.selectedWinners,
    randomizerCurrentWinners: randomizer.currentWinners,
    randomizerAnimationPool: randomizer.animationPool,
    randomizerHistory: randomizer.history,
    randomizerRunId: randomizer.runId,
    photoWallBaseUrl: photoWall.baseUrl,
    photoWallImageCount: photoWall.imageCount,
    photoWallImageExt: photoWall.imageExt,
    photoWallGridColumns: photoWall.gridColumns,
    photoWallAnimate: photoWall.animate,
    photoWallKenBurns: photoWall.kenBurns,
    photoWallTileVisible: photoWall.tileVisible,
    videoWallHorizontalItems: videoWall.horizontalItems,
    videoWallHorizontalPosterUrl: videoWall.horizontalPosterUrl,
    videoWallVerticalItems: videoWall.verticalItems,
    videoWallVerticalPosterUrl: videoWall.verticalPosterUrl,
    videoWallTileVisible: videoWall.tileVisible,
    videoWallTileCoverUrl: videoWall.tileCoverUrl,
    videoWallProjectorShowHorizontal: videoWall.projectorShowHorizontal,
    videoWallProjectorShowVertical: videoWall.projectorShowVertical,
    videoWallProjectorMaxVideos: videoWall.projectorMaxVideos,
    videoWallProjectorActiveSeconds: videoWall.projectorActiveSeconds,
    videoWallProjectorFreezeSeconds: videoWall.projectorFreezeSeconds,
    reportTitle: adminReport.reportTitle,
    reportModules: adminReport.reportModules,
    reportVoteQuestionIds: adminReport.reportVoteQuestionIds,
    reportQuizQuestionIds: adminReport.reportQuizQuestionIds,
    reportQuizSubQuizIds: adminReport.reportQuizSubQuizIds,
    reportSubQuizHideParticipantTableIds: adminReport.reportSubQuizHideParticipantTableIds,
    reportRandomizerRunIds: adminReport.reportRandomizerRunIds,
    reportReactionsWidgetIds: adminReport.reportReactionsWidgetIds,
    reportSpeakerQuestionIds: speakerQuestions.reportSpeakerQuestionIds,
    reportFeedbackFormIds: adminReport.reportFeedbackFormIds,
    reportPublished: adminReport.reportPublished,
    brandPrimaryColor: branding.brandPrimaryColor,
    brandAccentColor: branding.brandAccentColor,
    brandSurfaceColor: branding.brandSurfaceColor,
    brandTextColor: branding.brandTextColor,
    brandInputTextColor: branding.brandInputTextColor,
    brandFontFamily: branding.brandFontFamily,
    brandFontUrl: branding.brandFontUrl,
    brandFontUrls: branding.brandFontUrls,
    projectorQuestionFontFamily: branding.projectorQuestionFontFamily,
    projectorQuestionFontUrl: branding.projectorQuestionFontUrl,
    projectorQuestionFontUrls: branding.projectorQuestionFontUrls,
    brandLogoUrl: branding.brandLogoUrl,
    brandPlayerBackgroundImageUrl: branding.brandPlayerBackgroundImageUrl,
    brandPlayerBackgroundAnchor: branding.brandPlayerBackgroundAnchor,
    brandProjectorBackgroundImageUrl: branding.brandProjectorBackgroundImageUrl,
    brandProjectorBackgroundAnchor: branding.brandProjectorBackgroundAnchor,
    brandBodyBackgroundColor: branding.brandBodyBackgroundColor,
    brandTheme: branding.brandTheme,
    appliedEventThemeName,
    appliedEventThemeKey,
  });

  const emitPublicViewSetRef = useRef(emitPublicViewSet);
  emitPublicViewSetRef.current = emitPublicViewSet;
  emitPublicViewPatchRef.current = emitPublicViewPatch;
  emitBrandingPatchRef.current = emitBrandingPatch;
  playerTileBrandSettersRef.current = {
    setSpeakerTileBackgroundColor: playerTiles.setSpeakerTileBackgroundColor,
    setSpeakerTileTextColor: playerTiles.setSpeakerTileTextColor,
    setProgramTileBackgroundColor: playerTiles.setProgramTileBackgroundColor,
    setProgramTileTextColor: playerTiles.setProgramTileTextColor,
  };

  const persistCloudManualSnapshot = useCallback(
    (forms: QuestionForm[]) => {
      void persistTagCloudManual(buildCloudManualFromQuestions(forms));
    },
    [persistTagCloudManual],
  );

  const updateShowFirstCorrectAnswerer = useCallback(
    (next: boolean, questionIdForProjector?: string) => {
      setShowFirstCorrectAnswerer(next);
      if (next && questionIdForProjector) {
        setPublicViewMode("question");
        setPublicViewQuestionId(questionIdForProjector);
        setQuestionRevealStage("results");
      }
      if (!quizId) return;
      if (next && questionIdForProjector) {
        emitPublicViewSet({
          mode: "question",
          questionId: questionIdForProjector,
          questionRevealStage: "results",
          showFirstCorrectAnswerer: true,
        });
      } else {
        emitPublicViewPatch({ showFirstCorrectAnswerer: next });
      }
    },
    [emitPublicViewPatch, emitPublicViewSet, quizId],
  );

  const questionEditor = useAdminQuestionEditor({
    quizId,
    questionForms,
    setQuestionForms,
    subQuizSheets,
    setSubQuizSheets,
    selectedQuestionIndex,
    setSelectedQuestionIndex,
    setQuestionId,
    questionResults,
    persistQuestions,
    persistCloudManualSnapshot,
    lastPersistQuestionsErrorRef,
    patchQuestionProjectorSettings,
    patchQuestionAdminDone,
    setMessage,
    pinExpandedSubQuiz,
    setExpandedSubQuizId,
    setRoomQuestionsTab,
    syncedSubQuizIdsKeyRef,
    publicViewMode,
    publicViewQuestionId,
    setPublicViewMode,
    setPublicViewQuestionId,
    setPublicDebateCompareQuestionId,
    setQuestionRevealStage,
    emitPublicViewSet,
    emitPublicViewPatch,
    resultsSubQuizId,
    setResultsSubQuizId,
    playerVisibleResultQuestionIds,
    setPlayerVisibleResultQuestionIds,
    playerVisibleDebateSeriesIds,
    setPlayerVisibleDebateSeriesIds,
    playerTiles,
    adminReport,
    showFirstCorrectAnswerer,
    setShowFirstCorrectAnswerer,
    updateShowFirstCorrectAnswerer,
  });

  setPublicResultsViewRef.current = questionEditor.setPublicResultsView;

  useAdminEventBootstrap({
    eventName,
    isAuth,
    checkSession,
    loadRoom,
  });

  useEffect(() => {
    if (!isAuth) return;
    const needFeedbackCatalog =
      activeSection === "report" ||
      (activeSection === "questions" && roomQuestionsTab === "feedback");
    if (needFeedbackCatalog) void feedbackCatalog.ensureCatalogLoaded();
  }, [isAuth, activeSection, roomQuestionsTab, feedbackCatalog.ensureCatalogLoaded]);

  useEffect(() => {
    if (isAuth && activeSection === "branding") {
      void loadFontLibrary();
      void loadEventThemes();
    }
  }, [isAuth, activeSection, loadFontLibrary, loadEventThemes]);

  const prevOnlineUsersCountRef = useRef(0);
  useEffect(() => {
    if (!participantNicknamesPollEnabled) return;
    if (onlineUsersCount > prevOnlineUsersCountRef.current) {
      void refreshEventParticipantNicknames();
    }
    prevOnlineUsersCountRef.current = onlineUsersCount;
  }, [onlineUsersCount, refreshEventParticipantNicknames, participantNicknamesPollEnabled]);

  useEffect(() => {
    setupSocketListeners();
    return () => {
      clearSocketListeners();
    };
  }, [clearSocketListeners, setupSocketListeners]);

  useEffect(() => {
    const onConnect = () => setAdminSocketStatus("connected");
    const onDisconnect = () => setAdminSocketStatus("disconnected");
    const onConnectError = () => setAdminSocketStatus("disconnected");
    const onReconnectAttempt = () => setAdminSocketStatus("connecting");
    const onReconnect = () => setAdminSocketStatus("connected");

    if (socket.connected) setAdminSocketStatus("connected");
    else setAdminSocketStatus("connecting");

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.io.on("reconnect_attempt", onReconnectAttempt);
    socket.io.on("reconnect", onReconnect);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.io.off("reconnect_attempt", onReconnectAttempt);
      socket.io.off("reconnect", onReconnect);
    };
  }, []);

  useEffect(() => {
    const syncStatusFromSocket = () => {
      setAdminSocketStatus((prev) => {
        if (socket.connected) return "connected";
        return prev === "connected" ? "disconnected" : prev;
      });
    };
    syncStatusFromSocket();
    const timerId = window.setInterval(syncStatusFromSocket, 1000);
    return () => window.clearInterval(timerId);
  }, []);

  /** Подтянуть сохранённое на сервере состояние экрана (включая цвета) после loadRoom */
  const applyRoomPublicViewFromServerRef = useRef<(pv: PublicViewPayload) => void>(() => {});
  applyRoomPublicViewFromServerRef.current = (pv) => {
    recordServerPublicView({
      mode: pv.mode,
      questionId: pv.questionId,
      questionRevealStage: pv.questionRevealStage,
      showFirstCorrectAnswerer: pv.showFirstCorrectAnswerer,
      showVoteCount: pv.showVoteCount,
      geoPollShowAnswerList: pv.geoPollShowAnswerList,
      geoPollRegionHeatEnabled: pv.geoPollRegionHeatEnabled,
      showQuestionTitle: pv.showQuestionTitle,
      leaderboardSubQuizId: pv.leaderboardSubQuizId,
      highlightedLeadersCount: pv.highlightedLeadersCount,
    });
    if (isSupportedPublicMode(pv.mode)) {
      setPublicViewMode(pv.mode);
    }
    setPublicViewQuestionId(typeof pv.questionId === "string" ? pv.questionId : undefined);
    setPublicDebateCompareQuestionId(
      typeof pv.debateCompareQuestionId === "string" ? pv.debateCompareQuestionId : undefined,
    );
    setQuestionRevealStage(pv.questionRevealStage === "results" ? "results" : "options");
    if (typeof pv.highlightedLeadersCount === "number") {
      setHighlightedLeadersCount(pv.highlightedLeadersCount);
    }
    if (typeof pv.leaderboardSubQuizId === "string" && pv.leaderboardSubQuizId.trim()) {
      setResultsSubQuizId(pv.leaderboardSubQuizId.trim());
    }
    const qid = typeof pv.questionId === "string" ? pv.questionId : undefined;
    if (qid) setQuestionForms((prev) => patchQuestionsFromPublicView(prev, pv));
    const cloudManual = readCloudManualFromPublicView(pv);
    setQuestionForms((prev) => applyCloudManualToQuestions(prev, cloudManual));
    branding.applyFromPublicView(pv);
    if (typeof pv.appliedEventThemeName === "string" && pv.appliedEventThemeName.trim()) {
      setAppliedEventThemeName(pv.appliedEventThemeName.trim());
    } else {
      setAppliedEventThemeName(undefined);
    }
    if (typeof pv.appliedEventThemeKey === "string" && pv.appliedEventThemeKey.trim()) {
      setAppliedEventThemeKey(pv.appliedEventThemeKey.trim());
    } else {
      setAppliedEventThemeKey(undefined);
    }
    if (typeof pv.showFirstCorrectAnswerer === "boolean") {
      setShowFirstCorrectAnswerer(pv.showFirstCorrectAnswerer);
    }
    if (typeof pv.firstCorrectWinnersCount === "number") {
      setFirstCorrectWinnersCount(clampInt(pv.firstCorrectWinnersCount, 1, 20));
    }
    speakerQuestions.applyRoomPublicViewSlice(pv);
    randomizer.applyFromPublicView(pv, { roomLoad: true });
    photoWall.applyFromPublicView(pv);
    videoWall.applyFromPublicView(pv);
    adminReport.applyFromPublicView(pv);
    adminReactions.applyFromPublicView(pv);
    projectorTimeline.applyFromPublicView(pv);
    const nextBanners = getPublicBanners(pv.playerBanners);
    playerTiles.applyFromPublicView(pv, nextBanners);
    if (Array.isArray(pv.playerVisibleResultQuestionIds)) {
      setPlayerVisibleResultQuestionIds(
        pv.playerVisibleResultQuestionIds.filter((x): x is string => typeof x === "string"),
      );
    }
    if (Array.isArray(pv.playerVisibleDebateSeriesIds)) {
      setPlayerVisibleDebateSeriesIds(
        pv.playerVisibleDebateSeriesIds.filter((x): x is string => typeof x === "string"),
      );
    }
    if (typeof pv.debateSeriesShowRounds === "boolean") {
      setDebateSeriesShowRounds(pv.debateSeriesShowRounds);
    }
  };

  useEffect(() => {
    if (!room?.publicView || typeof room.publicView !== "object") return;
    applyRoomPublicViewFromServerRef.current(normalizePublicViewState(room.publicView));
  }, [room?.id, room?.publicView]);

  useEffect(() => {
    const title = editableTitle.trim() || room?.title?.trim();
    document.title = title || "МИЮ";
  }, [editableTitle, room?.title]);

  useEffect(() => {
    setEditableTitle(room?.title ?? "");
  }, [room?.title]);

  const adminBannerSeverity = useMemo((): "success" | "warning" | "info" => {
    if (!message) return "info";
    if (/сохранен|сохранена|добавлен|обнулен|завершен|удалён|удален/i.test(message))
      return "success";
    if (/сначала|не найден|пустой|неверн|ошибк/i.test(message.toLowerCase())) return "warning";
    return "info";
  }, [message]);

  const currentPublicScreenText = useMemo(() => {
    return getCurrentPublicScreenText({
      mode: publicViewMode,
      projectorJoinQrVisible: branding.projectorJoinQrVisible,
      eventTitle: room?.title,
    });
  }, [publicViewMode, branding.projectorJoinQrVisible, room?.title]);
  const handleApplyEventTheme = useCallback(
    async (selection: EventThemeSelection) => {
      try {
        await applyEventThemeSelection({
          selection,
          apiBase: API_BASE,
          emitBrandingPatch,
          applyFromEventThemeBranding: branding.applyFromEventThemeBranding,
          applyBrandThemeLocally: branding.applyBrandThemeLocally,
          tileBrandSetters: playerTileBrandSettersRef.current,
          onAppliedName: setAppliedEventThemeName,
          onAppliedKey: setAppliedEventThemeKey,
        });
        setMessage("Тема применена");
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Не удалось применить тему");
      }
    },
    [branding, emitBrandingPatch],
  );
  const brandingProps = useAdminBrandingProps({
    brandTheme: branding.brandTheme,
    onBrandThemeChange: branding.handleBrandThemeChange,
    projectorBackground: branding.projectorBackground,
    setProjectorBackground: branding.setProjectorBackground,
    brandBodyBackgroundColor: branding.brandBodyBackgroundColor,
    setBrandBodyBackgroundColor: branding.setBrandBodyBackgroundColor,
    voteQuestionTextColor: branding.voteQuestionTextColor,
    setVoteQuestionTextColor: branding.setVoteQuestionTextColor,
    voteOptionTextColor: branding.voteOptionTextColor,
    setVoteOptionTextColor: branding.setVoteOptionTextColor,
    voteOptionBorderColor: branding.voteOptionBorderColor,
    setVoteOptionBorderColor: branding.setVoteOptionBorderColor,
    voteProgressTrackColor: branding.voteProgressTrackColor,
    setVoteProgressTrackColor: branding.setVoteProgressTrackColor,
    voteProgressBarColor: branding.voteProgressBarColor,
    setVoteProgressBarColor: branding.setVoteProgressBarColor,
    geoPollMarkerColor: branding.geoPollMarkerColor,
    setGeoPollMarkerColor: branding.setGeoPollMarkerColor,
    geoPollRegionFillIdle: branding.geoPollRegionFillIdle,
    setGeoPollRegionFillIdle: branding.setGeoPollRegionFillIdle,
    geoPollRegionFillVoted: branding.geoPollRegionFillVoted,
    setGeoPollRegionFillVoted: branding.setGeoPollRegionFillVoted,
    geoPollRegionStrokeIdle: branding.geoPollRegionStrokeIdle,
    setGeoPollRegionStrokeIdle: branding.setGeoPollRegionStrokeIdle,
    geoPollRegionStrokeVoted: branding.geoPollRegionStrokeVoted,
    setGeoPollRegionStrokeVoted: branding.setGeoPollRegionStrokeVoted,
    geoPollRegionHeatScale: branding.geoPollRegionHeatScale,
    setGeoPollRegionHeatScale: branding.setGeoPollRegionHeatScale,
    geoPollScreenBackground: branding.geoPollScreenBackground,
    setGeoPollScreenBackground: branding.setGeoPollScreenBackground,
    playerVoteOptionTextColor: branding.playerVoteOptionTextColor,
    setPlayerVoteOptionTextColor: branding.setPlayerVoteOptionTextColor,
    playerVoteProgressBarColor: branding.playerVoteProgressBarColor,
    setPlayerVoteProgressBarColor: branding.setPlayerVoteProgressBarColor,
    networkingProfileBackgroundColor: branding.networkingProfileBackgroundColor,
    setNetworkingProfileBackgroundColor: branding.setNetworkingProfileBackgroundColor,
    networkingProfileTextColor: branding.networkingProfileTextColor,
    setNetworkingProfileTextColor: branding.setNetworkingProfileTextColor,
    networkingProjectorIconColor: branding.networkingProjectorIconColor,
    setNetworkingProjectorIconColor: branding.setNetworkingProjectorIconColor,
    networkingNavIconColor: branding.networkingNavIconColor,
    setNetworkingNavIconColor: branding.setNetworkingNavIconColor,
    projectorJoinQrOverlayVisible: branding.projectorJoinQrOverlayVisible,
    setProjectorJoinQrOverlayVisible: branding.setProjectorJoinQrOverlayVisible,
    projectorJoinQrOverlaySizePx: branding.projectorJoinQrOverlaySizePx,
    setProjectorJoinQrOverlaySizePx: branding.setProjectorJoinQrOverlaySizePx,
    projectorJoinQrOverlayInsetVerticalPx: branding.projectorJoinQrOverlayInsetVerticalPx,
    projectorJoinQrOverlayInsetHorizontalPx: branding.projectorJoinQrOverlayInsetHorizontalPx,
    setProjectorJoinQrOverlayInsetVerticalPx: branding.setProjectorJoinQrOverlayInsetVerticalPx,
    setProjectorJoinQrOverlayInsetHorizontalPx: branding.setProjectorJoinQrOverlayInsetHorizontalPx,
    projectorJoinQrOverlayCorner: branding.projectorJoinQrOverlayCorner,
    setProjectorJoinQrOverlayCorner: branding.setProjectorJoinQrOverlayCorner,
    cloudQuestionColor: branding.cloudQuestionColor,
    setCloudQuestionColor: branding.setCloudQuestionColor,
    cloudTopTagColor: branding.cloudTopTagColor,
    setCloudTopTagColor: branding.setCloudTopTagColor,
    cloudCorrectTagColor: branding.cloudCorrectTagColor,
    setCloudCorrectTagColor: branding.setCloudCorrectTagColor,
    cloudTagColors: branding.cloudTagColors,
    setCloudTagColors: branding.setCloudTagColors,
    cloudDensity: branding.cloudDensity,
    setCloudDensity: branding.setCloudDensity,
    cloudTagPadding: branding.cloudTagPadding,
    setCloudTagPadding: branding.setCloudTagPadding,
    cloudSpiral: branding.cloudSpiral,
    setCloudSpiral: branding.setCloudSpiral,
    cloudAnimationStrength: branding.cloudAnimationStrength,
    setCloudAnimationStrength: branding.setCloudAnimationStrength,
    brandPrimaryColor: branding.brandPrimaryColor,
    setBrandPrimaryColor: branding.setBrandPrimaryColor,
    brandAccentColor: branding.brandAccentColor,
    setBrandAccentColor: branding.setBrandAccentColor,
    brandSurfaceColor: branding.brandSurfaceColor,
    setBrandSurfaceColor: branding.setBrandSurfaceColor,
    brandTextColor: branding.brandTextColor,
    setBrandTextColor: branding.setBrandTextColor,
    brandInputTextColor: branding.brandInputTextColor,
    setBrandInputTextColor: branding.setBrandInputTextColor,
    brandFontFamily: branding.brandFontFamily,
    setBrandFontFamily: branding.setBrandFontFamily,
    setBrandFontUrl: branding.setBrandFontUrl,
    setBrandFontUrls: branding.setBrandFontUrls,
    projectorQuestionFontFamily: branding.projectorQuestionFontFamily,
    setProjectorQuestionFontFamily: branding.setProjectorQuestionFontFamily,
    setProjectorQuestionFontUrl: branding.setProjectorQuestionFontUrl,
    setProjectorQuestionFontUrls: branding.setProjectorQuestionFontUrls,
    availableFonts,
    onUploadMediaError: setMessage,
    brandLogoUrl: branding.brandLogoUrl,
    setBrandLogoUrl: branding.setBrandLogoUrl,
    brandPlayerBackgroundImageUrl: branding.brandPlayerBackgroundImageUrl,
    setBrandPlayerBackgroundImageUrl: branding.setBrandPlayerBackgroundImageUrl,
    brandPlayerBackgroundAnchor: branding.brandPlayerBackgroundAnchor,
    setBrandPlayerBackgroundAnchor: branding.setBrandPlayerBackgroundAnchor,
    brandProjectorBackgroundImageUrl: branding.brandProjectorBackgroundImageUrl,
    setBrandProjectorBackgroundImageUrl: branding.setBrandProjectorBackgroundImageUrl,
    brandProjectorBackgroundAnchor: branding.brandProjectorBackgroundAnchor,
    setBrandProjectorBackgroundAnchor: branding.setBrandProjectorBackgroundAnchor,
    onUploadMedia: uploadBannerMedia,
    emitBrandingPatch,
    eventThemeApplyProps: {
      customThemes,
      themesLoading,
      appliedEventThemeName,
      appliedEventThemeKey,
      brandTheme: branding.brandTheme,
      onApply: handleApplyEventTheme,
    },
  });

  function resetAllAnswers() {
    if (!quizId) return;
    socket.emit("admin:answers:reset-all", { quizId });
    setMessage("Все ответы и ручные правки результатов в комнате обнулены");
  }

  const resetDemoToDefault = useCallback(async () => {
    try {
      const res = await fetch(
        `${API_BASE}/api/admin/rooms/${encodeURIComponent(eventName)}/reset-test-data`,
        {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({}), // endpoint currently doesn't use body
        },
      );
      if (!res.ok) {
        setMessage("Не удалось сбросить demo");
        return;
      }
      const data = (await res.json()) as { quizId?: string };
      setConfirmResetDemoOpen(false);
      setMessage("Demo сброшен");
      await loadRoom();
      socket.emit("results:subscribe", { slug: eventName });
      socket.emit("speaker:questions:subscribe", { slug: eventName, viewer: "admin" });
      if (data.quizId) {
        socket.emit("quiz:state:refresh", { quizId: data.quizId });
      } else if (quizId) {
        socket.emit("quiz:state:refresh", { quizId });
      }
    } catch {
      setConfirmResetDemoOpen(false);
      setMessage("Не удалось сбросить demo");
    }
  }, [API_BASE, eventName, loadRoom, quizId, setMessage]);

  async function uploadBannerMedia(file: File): Promise<string> {
    const form = new FormData();
    form.append("file", file);
    const response = await fetch(`${API_BASE}/api/admin/media/upload`, {
      method: "POST",
      credentials: "include",
      body: form,
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(parseApiErrorMessage(payload, "Не удалось загрузить файл"));
    }
    const payload = (await response.json()) as { url: string };
    if (!payload?.url) throw new Error("Сервер не вернул URL файла");
    setMessage("Картинка загружена");
    return payload.url;
  }

  const {
    saveSpeakerSettings,
    persistActiveSpeakerSession,
    persistSpeakerSessions,
    persistModeratorShowAll,
    setSpeakerQuestionOnScreen,
    hideSpeakerQuestion,
    restoreSpeakerQuestion,
    setSpeakerQuestionUserVisible,
    setSpeakerQuestionModeratorVisible,
    updateSpeakerQuestionText,
    deleteSpeakerQuestion,
  } = useSpeakerQuestionsAdminActions({
    quizId,
    speakerSettings: speakerQuestions.settings,
    setMessage,
  });

  const setSpeakerQuestionOnScreenAndOpenProjector = useCallback(
    (id: string, next: boolean) => {
      setSpeakerQuestionOnScreen(id, next);
      if (next) {
        setPublicResultsViewRef.current("speaker_questions");
        return;
      }
      const remainingOnScreen = (speakerQuestions.payload?.items ?? []).filter(
        (q) => q.id !== id && q.isOnScreen,
      ).length;
      if (shouldFallbackProjectorToTitleAfterSpeakerOff(remainingOnScreen)) {
        setPublicResultsViewRef.current("title");
      }
    },
    [setSpeakerQuestionOnScreen, speakerQuestions.payload?.items],
  );

  function updateHighlightedLeaders(nextValue: number) {
    const safe = Number.isFinite(nextValue) ? Math.max(0, Math.min(100, Math.trunc(nextValue))) : 0;
    setHighlightedLeadersCount(safe);
    if (!quizId) return;
    emitPublicViewPatch({ highlightedLeadersCount: safe });
    setMessage(`Подсветка TOP-${safe} сохранена`);
  }

  function resetResultsUiSettings() {
    setLeaderboardSort("place_asc");
    setHighlightedLeadersCount(3);
    setShowFirstCorrectAnswerer(false);
    setFirstCorrectWinnersCount(1);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(resultsUiStorageKey);
    }
    if (quizId) {
      setPublicViewMode("title");
      setPublicViewQuestionId(undefined);
      setQuestionRevealStage("options");
      emitPublicViewSet({
        mode: "title",
        questionRevealStage: "options",
        highlightedLeadersCount: 3,
        showFirstCorrectAnswerer: false,
        firstCorrectWinnersCount: 1,
      });
      setMessage("Настройки отображения результатов сброшены");
      return;
    }
    setPublicViewMode("title");
    setPublicViewQuestionId(undefined);
    setQuestionRevealStage("options");
  }

  function updateFirstCorrectWinnersCount(raw: number) {
    const safe = Math.max(1, Math.min(20, Math.trunc(Number.isFinite(raw) ? raw : 1)));
    setFirstCorrectWinnersCount(safe);
    if (!quizId) return;
    emitPublicViewPatch({ firstCorrectWinnersCount: safe });
  }

  const {
    isQuestionDialogOpen,
    questionDialogError,
    setQuestionDialogError,
    newOptionText,
    setNewOptionText,
    tagInputDialogQuestionIndex,
    tagResultsDialogQuestionIndex,
    tagResultsOrder,
    expandedQuestionSettingsIndex,
    setExpandedQuestionSettingsIndex,
    confirmResetQuestionIndex,
    setConfirmResetQuestionIndex,
    confirmResetSubQuizAnswers,
    setConfirmResetSubQuizAnswers,
    confirmDeleteQuestionIndex,
    confirmDeleteSubQuizId,
    defaultRankingQuizHint,
    defaultRankingJuryHint,
    addSubQuizSheet,
    requestRemoveSubQuizSheet,
    closeDeleteSubQuizDialog,
    runConfirmedRemoveSubQuiz,
    addQuestionToSubQuiz,
    cloneQuestionAtIndex,
    cloneDebateSeries,
    addDebateSeriesRoundAtIndex,
    updateDebateSeries,
    removeDebateSeries,
    removeQuestion,
    requestRemoveQuestion,
    closeDeleteQuestionDialog,
    runConfirmedRemoveQuestion,
    updateQuestion,
    removeOption,
    fillRankingTiersDescending,
    setTagCloudTagPointsAt,
    setRankingTierAt,
    updateOption,
    confirmResetQuestionAnswersByIndex,
    runConfirmedResetQuestionAnswers,
    confirmResetSubQuizAnswersById,
    runConfirmedResetSubQuizAnswers,
    toggleQuestion,
    setPublicResultsView,
    setQuestionRevealStageForQuestion,
    updateQuestionShowVoteCount,
    updateQuestionGeoPollShowAnswerList,
    updateQuestionGeoPollRegionHeatEnabled,
    updateQuestionShowCorrectOption,
    toggleQuestionAdminDone,
    setQuestionsAdminDone,
    reorderVoteInList,
    reorderVoteDisplayBlocks,
    updateQuestionProjectorShowFirstCorrect,
    updateQuestionRankingProjectorMetric,
    patchQuestionProjectorFirstCorrectWinnersCount,
    commitQuestionProjectorFirstCorrectWinnersCount,
    toggleTagVisibility,
    updateTagCountOverride,
    clearTagCountOverride,
    applyInjectedTagListFromDialog,
    closeTagInputDialog,
    closeTagResultsDialog,
    openQuestionDialog,
    cancelQuestionDialog,
    saveQuestionDialogAndClose,
    commitNewOption,
    openTagInputDialog,
    openTagResultsDialog,
    updateOptionVoteCountOverride,
    clearOptionVoteCountOverride,
    resetOptionVoteCountOverrides,
    togglePlayerVisibleResultQuestionId,
    togglePlayerVisibleDebateSeriesId,
  } = questionEditor;

  const questionsSectionBindings = useMemo(
    () =>
      buildAdminQuestionsSectionSharedBindings({
        eventName,
        expandedQuestionSettingsIndex,
        setExpandedQuestionSettingsIndex,
        questionResults,
        publicViewMode,
        publicViewQuestionId,
        publicDebateCompareQuestionId,
        setMessage,
        openQuestionDialog,
        setPublicResultsView,
        updateQuestionShowVoteCount,
        updateQuestionGeoPollShowAnswerList,
        updateQuestionGeoPollRegionHeatEnabled,
        updateQuestionShowCorrectOption,
        openTagInputDialog,
        openTagResultsDialog,
        updateOptionVoteCountOverride,
        clearOptionVoteCountOverride,
        resetOptionVoteCountOverrides,
        confirmResetQuestionAnswersByIndex,
        toggleQuestion,
        updateQuestionProjectorShowFirstCorrect,
        patchQuestionProjectorFirstCorrectWinnersCount,
        commitQuestionProjectorFirstCorrectWinnersCount,
        updateQuestionRankingProjectorMetric,
        showFirstCorrectAnswerer,
        updateShowFirstCorrectAnswerer,
        questionRevealStage,
        setQuestionRevealStageForQuestion,
        playerVisibleResultQuestionIds,
        togglePlayerVisibleResultQuestionId,
        playerVisibleDebateSeriesIds,
        togglePlayerVisibleDebateSeriesId,
      }),
    [
      eventName,
      expandedQuestionSettingsIndex,
      questionResults,
      publicViewMode,
      publicViewQuestionId,
      publicDebateCompareQuestionId,
      openQuestionDialog,
      setPublicResultsView,
      updateQuestionShowVoteCount,
      updateQuestionGeoPollShowAnswerList,
      updateQuestionGeoPollRegionHeatEnabled,
      updateQuestionShowCorrectOption,
      openTagInputDialog,
      openTagResultsDialog,
      updateOptionVoteCountOverride,
      clearOptionVoteCountOverride,
      resetOptionVoteCountOverrides,
      confirmResetQuestionAnswersByIndex,
      updateQuestionProjectorShowFirstCorrect,
      patchQuestionProjectorFirstCorrectWinnersCount,
      commitQuestionProjectorFirstCorrectWinnersCount,
      updateQuestionRankingProjectorMetric,
      showFirstCorrectAnswerer,
      updateShowFirstCorrectAnswerer,
      questionRevealStage,
      setQuestionRevealStageForQuestion,
      playerVisibleResultQuestionIds,
      togglePlayerVisibleResultQuestionId,
      playerVisibleDebateSeriesIds,
      togglePlayerVisibleDebateSeriesId,
    ],
  );

  const speakerPanelActions = useMemo(
    () => ({
      onToggleEnabled: speakerQuestions.panelSetters.setEnabled,
      onReactionsTextChange: speakerQuestions.panelSetters.setReactionsText,
      onToggleShowAuthorOnScreen: speakerQuestions.panelSetters.setShowAuthorOnScreen,
      onToggleShowRecipientOnScreen: speakerQuestions.panelSetters.setShowRecipientOnScreen,
      onToggleShowReactionsOnScreen: speakerQuestions.panelSetters.setShowReactionsOnScreen,
      onToggleAllowAllSpeakersTarget: speakerQuestions.panelSetters.setAllowAllSpeakersTarget,
      onToggleModeratorShowAll: (next: boolean) => {
        speakerQuestions.panelSetters.setModeratorShowAll(next);
        persistModeratorShowAll(next);
      },
      onSessionsChange: speakerQuestions.panelSetters.setSessions,
      onPersistSessions: (
        next: typeof speakerQuestions.settings.sessions,
        activeSpeakerSessionId?: string | null,
      ) => {
        speakerQuestions.panelSetters.setSessions(next);
        if (activeSpeakerSessionId !== undefined) {
          speakerQuestions.panelSetters.setActiveSpeakerSessionId(activeSpeakerSessionId);
        }
        persistSpeakerSessions(next, activeSpeakerSessionId);
      },
      onActiveSpeakerSessionIdChange: (next: string | null) => {
        speakerQuestions.panelSetters.setActiveSpeakerSessionId(next);
        persistActiveSpeakerSession(next);
      },
      onSaveSettings: saveSpeakerSettings,
      moderatorPageUrl: room?.slug ? buildSpeakerModeratorUrl(room.slug) : undefined,
    }),
    [
      speakerQuestions.panelSetters,
      speakerQuestions.settings.sessions,
      saveSpeakerSettings,
      persistActiveSpeakerSession,
      persistSpeakerSessions,
      persistModeratorShowAll,
      room?.slug,
    ],
  );

  return (
    <Container
      maxWidth={false}
      disableGutters
      sx={{
        p: 0,
        m: 0,
        maxWidth: "none",
        minHeight: "100dvh",
        height: isAuth && room ? "100dvh" : "auto",
        display: "flex",
        flexDirection: "column",
        overflow: isAuth && room ? "hidden" : "visible",
      }}
    >
      <Snackbar
        key={message || "_closed"}
        open={!!message}
        autoHideDuration={ADMIN_BANNER_AUTO_HIDE_MS}
        onClose={(_, reason) => {
          if (reason === "clickaway") return;
          setMessage("");
        }}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
        sx={{
          top: { xs: "16px !important", sm: "24px !important" },
          zIndex: (theme) => theme.zIndex.snackbar + 150,
        }}
      >
        <Alert
          variant="filled"
          severity={adminBannerSeverity}
          onClose={() => setMessage("")}
          sx={{
            minWidth: { xs: "min(100vw - 32px, 420px)", sm: 380 },
            maxWidth: "min(calc(100vw - 32px), 560px)",
            boxShadow: 3,
            alignItems: "center",
          }}
        >
          {message}
        </Alert>
      </Snackbar>
      {!authChecked || (isAuth && roomLoading && !room) ? <RouteLoadingFallback /> : null}
      {authChecked && !isAuth ? (
        <Box
          sx={{
            minHeight: "100dvh",
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            px: 2,
          }}
        >
          <AdminLoginForm
            onSuccess={() =>
              checkSession().then((ok) => {
                if (!ok) return;
                setupSocketListeners();
              })
            }
          />
        </Box>
      ) : null}
      {authChecked && isAuth && !room && !roomLoading && roomLoadError ? (
        <Box
          sx={{
            minHeight: "100dvh",
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            px: 2,
          }}
        >
          <Stack spacing={2} sx={{ maxWidth: 520, width: "100%" }}>
            <Alert severity="error">{roomLoadError}</Alert>
            <Button variant="contained" onClick={() => void loadRoom()}>
              Повторить
            </Button>
          </Stack>
        </Box>
      ) : null}
      {isAuth && room && (
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <AdminEventStatusBar
            currentPublicScreenText={currentPublicScreenText}
            adminSocketStatus={adminSocketStatus}
            onlineUsersCount={onlineUsersCount}
            adminLogin={adminLogin}
          />
          <Stack direction="row" spacing={0} alignItems="stretch" sx={{ flex: 1, minHeight: 0 }}>
            <AdminEventNavSidebar
              activeSection={activeSection}
              onSectionChange={setActiveSection}
              sectionBadges={{ speakers: speakersNavBadge }}
            />
            <Box
              sx={{
                flex: 1,
                minWidth: 0,
                minHeight: 0,
                mt: 0,
                overflowX: "hidden",
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <Stack
                spacing={0}
                sx={{
                  width: "100%",
                  minWidth: 0,
                  // Questions tab scrolls internally; other sections need content height so the
                  // outer panel's overflowY:auto can scroll (flex:1 + minHeight:0 would clip).
                  ...(activeSection === "questions"
                    ? { flex: 1, minHeight: 0 }
                    : { flex: "0 0 auto", pb: 2 }),
                }}
              >
                <AdminEventSectionRouter
                  activeSection={activeSection}
                  general={{
                    editableTitle,
                    setEditableTitle,
                    saveQuizTitle,
                    eventSlug: room.slug,
                    showEventTitleOnPlayer: playerTiles.showEventTitleOnPlayer,
                    onToggleShowEventTitleOnPlayer: playerTiles.updateShowEventTitleOnPlayer,
                    playerAutoJoinRandomNickname: playerTiles.playerAutoJoinRandomNickname,
                    onTogglePlayerAutoJoinRandomNickname:
                      playerTiles.updatePlayerAutoJoinRandomNickname,
                    networkingEnabled: projectorTimeline.networkingEnabled,
                    onNetworkingEnabledChange: projectorTimeline.setNetworkingEnabledRemote,
                    networkingJoinFormMode: projectorTimeline.networkingJoinFormMode,
                    onNetworkingJoinFormModeChange: (mode) => {
                      projectorTimeline.setNetworkingJoinFormMode(mode);
                      emitPublicViewPatch({ networkingJoinFormMode: mode });
                    },
                    networkingJoinFormFields: projectorTimeline.networkingJoinFormFields,
                    onNetworkingJoinFormFieldsChange: (fields) => {
                      projectorTimeline.setNetworkingJoinFormFields(fields);
                      emitPublicViewPatch({ networkingJoinFormFields: fields });
                    },
                    networkingJoinFormCopy: projectorTimeline.networkingJoinFormCopy,
                    onNetworkingJoinFormCopyChange: (copy) => {
                      projectorTimeline.setNetworkingJoinFormCopy(copy);
                      emitPublicViewPatch({ networkingJoinFormCopy: copy });
                    },
                    networkingDefaultTab: projectorTimeline.networkingDefaultTab,
                    onNetworkingDefaultTabChange: (tab) => {
                      projectorTimeline.setNetworkingDefaultTab(tab);
                      emitPublicViewPatch({ networkingDefaultTab: tab });
                    },
                    projectorJoinQrVisible: branding.projectorJoinQrVisible,
                    setProjectorJoinQrVisible: branding.setProjectorJoinQrVisible,
                    projectorBrowserZoom: branding.projectorBrowserZoom,
                    setProjectorBrowserZoom: branding.setProjectorBrowserZoom,
                    projectorContentMaxWidthPx: branding.projectorContentMaxWidthPx,
                    setProjectorContentMaxWidthPx: branding.setProjectorContentMaxWidthPx,
                    projectorJoinQrText: branding.projectorJoinQrText,
                    setProjectorJoinQrText: branding.setProjectorJoinQrText,
                    projectorJoinQrTextColor: branding.projectorJoinQrTextColor,
                    setProjectorJoinQrTextColor: branding.setProjectorJoinQrTextColor,
                    emitBrandingPatch,
                  }}
                  projector={{
                    timeline: projectorTimeline,
                    photoWallAvailable:
                      Boolean(photoWall.baseUrl.trim()) && photoWall.imageCount > 0,
                    videoWallAvailable:
                      videoWall.horizontalItems.length > 0 || videoWall.verticalItems.length > 0,
                  }}
                  questions={{
                    roomQuestionsTab,
                    onRoomQuestionsTabChange: setRoomQuestionsTab,
                    eventName,
                    quizId,
                    onlineUsersCount,
                    eventParticipantNicknames,
                    refreshEventParticipantNicknames,
                    feedbackForms: feedbackCatalog.feedbackForms,
                    setFeedbackForms: feedbackCatalog.setFeedbackForms,
                    syncFeedbackCatalogToReport: feedbackCatalog.syncCatalogToReport,
                    feedbackCatalogLoading: feedbackCatalog.catalogLoading,
                    subQuizSheets,
                    setSubQuizSheets,
                    questionForms,
                    selectedQuestionIndex,
                    expandedSubQuizId,
                    setExpandedSubQuizId,
                    votesIndexMap,
                    activeVoteIndices,
                    doneVoteIndices,
                    activeVotesSelectedListIndex,
                    doneVotesSelectedListIndex,
                    voteListManageMode,
                    setVoteListManageMode,
                    publicViewMode,
                    resultsSubQuizId,
                    firstCorrectWinnersCount,
                    setFirstCorrectWinnersCount,
                    highlightedLeadersCount,
                    setHighlightedLeadersCount,
                    questionsSectionBindings,
                    playerTiles,
                    randomizer,
                    adminReactions,
                    emitPublicViewPatch,
                    setPublicResultsView,
                    addSubQuizSheet,
                    addQuestionToSubQuiz,
                    saveSubQuizTitle: saveSubQuizTitleApi,
                    requestRemoveSubQuizSheet,
                    toggleQuestion,
                    updateFirstCorrectWinnersCount,
                    updateHighlightedLeaders,
                    confirmResetSubQuizAnswersById,
                    toggleQuestionAdminDone,
                    setQuestionsAdminDone,
                    reorderVoteInList,
                    reorderVoteDisplayBlocks,
                    cloneQuestionAtIndex,
                    cloneDebateSeries,
                    addDebateSeriesRoundAtIndex,
                    updateDebateSeries,
                    removeDebateSeries,
                    removeQuestion,
                    debateSeriesShowRounds,
                    onToggleDebateSeriesShowRounds: () => {
                      setDebateSeriesShowRounds((prev) => {
                        const next = !prev;
                        emitPublicViewPatch({ debateSeriesShowRounds: next });
                        return next;
                      });
                    },
                  }}
                  speakers={{
                    eventName,
                    speakerQuestions,
                    panelActions: speakerPanelActions,
                    onHide: hideSpeakerQuestion,
                    onRestore: restoreSpeakerQuestion,
                    onSetUserVisible: setSpeakerQuestionUserVisible,
                    onSetModeratorVisible: setSpeakerQuestionModeratorVisible,
                    onSetOnScreen: setSpeakerQuestionOnScreenAndOpenProjector,
                    onUpdateQuestionText: updateSpeakerQuestionText,
                    onDeleteQuestion: deleteSpeakerQuestion,
                  }}
                  banners={{
                    eventName,
                    playerTiles,
                    photoWall,
                    videoWall,
                    subQuizzesForReport,
                    brandPrimaryColor: branding.brandPrimaryColor,
                    playerVoteOptionTextColor: branding.playerVoteOptionTextColor,
                    photoWallCollageSrcs,
                    videoWallTileCoverUrl,
                    uploadBannerMedia,
                    onUploadError: setMessage,
                  }}
                  photoWall={photoWall}
                  videoWall={{
                    publicViewMode,
                    ...videoWall,
                    uploadMedia: uploadBannerMedia,
                    onUploadError: setMessage,
                  }}
                  more={{
                    eventName,
                    onResetAllAnswers: resetAllAnswers,
                    onRequestResetDemo: () => setConfirmResetDemoOpen(true),
                  }}
                  branding={brandingProps}
                  report={{
                    roomSlug: room.slug,
                    adminReport,
                    randomizer,
                    adminReactions,
                    speakerQuestions,
                    availableQuizQuestions,
                    availableVoteQuestions,
                    setMessage,
                  }}
                />
              </Stack>
            </Box>
          </Stack>
        </Box>
      )}
      {isAuth && !room && <Alert severity="warning">Комната не найдена.</Alert>}
      <AdminEventQuestionOverlays
        questionDialog={{
          open: isQuestionDialogOpen,
          question: questionForms[selectedQuestionIndex],
          dialogError: questionDialogError,
          onDialogError: setQuestionDialogError,
          defaultRankingQuizHint,
          defaultRankingJuryHint,
          newOptionText,
          setNewOptionText,
          onCancel: cancelQuestionDialog,
          onSave: saveQuestionDialogAndClose,
          onRequestRemove: () => requestRemoveQuestion(selectedQuestionIndex),
          onUpdateQuestion: (patch) => updateQuestion(selectedQuestionIndex, patch),
          onUpdateOption: (oIndex, patch) => updateOption(selectedQuestionIndex, oIndex, patch),
          onRemoveOption: (oIndex) => removeOption(selectedQuestionIndex, oIndex),
          onCommitNewOption: commitNewOption,
          onSetTagCloudTagPointsAt: (tagIdx, raw) =>
            setTagCloudTagPointsAt(selectedQuestionIndex, tagIdx, raw),
          onSetRankingTierAt: (rankIdx, raw) =>
            setRankingTierAt(selectedQuestionIndex, rankIdx, raw),
          onFillRankingTiersDescending: () => fillRankingTiersDescending(selectedQuestionIndex),
          uploadBannerMedia,
        }}
        tagCloudDialogs={{
          tagInputQuestionIndex: tagInputDialogQuestionIndex,
          tagResultsQuestionIndex: tagResultsDialogQuestionIndex,
          questionForms,
          onQuestionFormsChange: setQuestionForms,
          questionResults,
          tagResultsOrder,
          onCloseTagInput: closeTagInputDialog,
          onApplyInjectedTagList: applyInjectedTagListFromDialog,
          onCloseTagResults: closeTagResultsDialog,
          onToggleTagVisibility: toggleTagVisibility,
          onUpdateTagCountOverride: updateTagCountOverride,
          onClearTagCountOverride: clearTagCountOverride,
        }}
        confirmDialogs={{
          confirmResetQuestionIndex,
          onCloseResetQuestion: () => setConfirmResetQuestionIndex(null),
          onConfirmResetQuestion: runConfirmedResetQuestionAnswers,
          confirmResetSubQuizAnswers,
          onCloseResetSubQuiz: () => setConfirmResetSubQuizAnswers(null),
          onConfirmResetSubQuiz: runConfirmedResetSubQuizAnswers,
          confirmDeleteSubQuizId,
          onCloseDeleteSubQuiz: closeDeleteSubQuizDialog,
          onConfirmDeleteSubQuiz: runConfirmedRemoveSubQuiz,
          confirmDeleteQuestionIndex,
          onCloseDeleteQuestion: closeDeleteQuestionDialog,
          onConfirmDeleteQuestion: runConfirmedRemoveQuestion,
          confirmResetDemoOpen,
          onCloseResetDemo: () => setConfirmResetDemoOpen(false),
          onConfirmResetDemo: resetDemoToDefault,
        }}
      />
    </Container>
  );
}
