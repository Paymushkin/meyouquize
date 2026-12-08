import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import type {
  LeaderboardItem,
  QuestionResult,
  SubQuizLeaderboardPayload,
} from "../admin/adminEventTypes";
import {
  normalizePublicViewState,
  toBrandingState,
  type PublicViewPayload,
  type PublicViewMode,
} from "../publicViewContract";
import { socket } from "../socket";
import type { SpeakerQuestionsPayload } from "../types/speakerQuestions";
import type { ReactionSession } from "../pages/quiz-play/types";
import { parseSocketErrorMessage } from "../utils/socketError";
import { patchQuestionsFromPublicView } from "../features/publicView/patchQuestionFromPublicView";
import { recordServerPublicView } from "../features/publicView/publicViewEmitCoordination";

type ActiveState = {
  activeQuestion: { id: string } | null;
  activeQuestions?: Array<{ id: string }>;
  reactionSession?: ReactionSession | null;
};
type QuestionFormPatchable = {
  id?: string;
  isActive?: boolean;
  showVoteCount?: boolean;
  geoPollShowAnswerList?: boolean;
  geoPollRegionHeatEnabled?: boolean;
  showCorrectOption?: boolean;
  showQuestionTitle?: boolean;
  hiddenTagTexts?: string[];
  injectedTagWords?: Array<{ text: string; count: number }>;
  tagCountOverrides?: Array<{ text: string; count: number }>;
};

type Params = {
  eventName: string;
  setQuestionId: (value: string) => void;
  setMessage: (value: string) => void;
  setQuestionResults: (rows: QuestionResult[]) => void;
  setLeaderboard: (rows: LeaderboardItem[]) => void;
  setLeaderboardsBySubQuiz: (rows: SubQuizLeaderboardPayload[]) => void;
  setPublicViewMode: (mode: PublicViewMode) => void;
  setPublicViewQuestionId: (id: string | undefined) => void;
  setPublicDebateCompareQuestionId?: (id: string | undefined) => void;
  setQuestionRevealStage: (value: "options" | "results") => void;
  setHighlightedLeadersCount: (value: number) => void;
  setQuestionForms: Dispatch<SetStateAction<QuestionFormPatchable[]>>;
  setProjectorBackground: (value: string) => void;
  setCloudQuestionColor: (value: string) => void;
  setCloudTagColors: (value: string[]) => void;
  setCloudTopTagColor: (value: string) => void;
  setCloudCorrectTagColor: (value: string) => void;
  setCloudDensity: (value: number) => void;
  setCloudTagPadding: (value: number) => void;
  setCloudSpiral: (value: "archimedean" | "rectangular") => void;
  setCloudAnimationStrength: (value: number) => void;
  setVoteQuestionTextColor: (value: string) => void;
  setVoteOptionTextColor: (value: string) => void;
  setVoteOptionBorderColor: (value: string) => void;
  setVoteProgressTrackColor: (value: string) => void;
  setVoteProgressBarColor: (value: string) => void;
  setGeoPollMarkerColor: (value: string) => void;
  setGeoPollRegionFillIdle: (value: string) => void;
  setGeoPollRegionFillVoted: (value: string) => void;
  setGeoPollRegionStrokeIdle: (value: string) => void;
  setGeoPollRegionStrokeVoted: (value: string) => void;
  setGeoPollRegionHeatScale: (value: import("@meyouquize/shared").GeoPollRegionHeatScale) => void;
  setGeoPollScreenBackground: (value: string) => void;
  setBrandPrimaryColor: (value: string) => void;
  setBrandAccentColor: (value: string) => void;
  setBrandSurfaceColor: (value: string) => void;
  setBrandTextColor: (value: string) => void;
  setBrandInputTextColor: (value: string) => void;
  setBrandFontFamily: (value: string) => void;
  setBrandFontUrl: (value: string) => void;
  setBrandFontUrls: (value: string[]) => void;
  setProjectorQuestionFontFamily: (value: string) => void;
  setProjectorQuestionFontUrl: (value: string) => void;
  setProjectorQuestionFontUrls: (value: string[]) => void;
  setBrandLogoUrl: (value: string) => void;
  setBrandPlayerBackgroundImageUrl: (value: string) => void;
  setBrandPlayerBackgroundAnchor: (
    value: import("@meyouquize/shared").BrandBackgroundAnchor,
  ) => void;
  setBrandProjectorBackgroundImageUrl: (value: string) => void;
  setBrandProjectorBackgroundAnchor: (
    value: import("@meyouquize/shared").BrandBackgroundAnchor,
  ) => void;
  setBrandBodyBackgroundColor: (value: string) => void;
  setBrandTheme: (value: import("@meyouquize/shared").BrandThemeId) => void;
  setAppliedEventThemeName?: (value: string | undefined) => void;
  setAppliedEventThemeKey?: (value: string | undefined) => void;
  setSpeakerTileBackgroundColor: (value: string) => void;
  setSpeakerTileTextColor: (value: string) => void;
  setProgramTileBackgroundColor: (value: string) => void;
  setProgramTileTextColor: (value: string) => void;
  setPlayerVoteOptionTextColor: (value: string) => void;
  setPlayerVoteProgressTrackColor: (value: string) => void;
  setPlayerVoteProgressBarColor: (value: string) => void;
  setNetworkingProfileBackgroundColor: (value: string) => void;
  setNetworkingProfileTextColor: (value: string) => void;
  setNetworkingProjectorIconColor: (value: string) => void;
  setNetworkingNavIconColor: (value: string) => void;
  setProjectorJoinQrVisible: (value: boolean) => void;
  setProjectorBrowserZoom: (value: number) => void;
  setProjectorContentMaxWidthPx: (value: number) => void;
  setProjectorJoinQrOverlayVisible: (value: boolean) => void;
  setProjectorJoinQrText: (value: string) => void;
  setProjectorJoinQrTextColor: (value: string) => void;
  setProjectorJoinQrOverlaySizePx: (value: number) => void;
  setProjectorJoinQrOverlayInsetVerticalPx: (value: number) => void;
  setProjectorJoinQrOverlayInsetHorizontalPx: (value: number) => void;
  setProjectorJoinQrOverlayCorner: (
    value: import("@meyouquize/shared").ProjectorJoinQrOverlayCorner,
  ) => void;
  setShowFirstCorrectAnswerer: (value: boolean) => void;
  setFirstCorrectWinnersCount: (value: number) => void;
  setSpeakerQuestionsPayload: (value: SpeakerQuestionsPayload | null) => void;
  setReactionSession?: (value: ReactionSession | null) => void;
  setReactionsOverlayText?: (value: string) => void;
  setReactionWidgets?: (value: Array<{ id: string; title: string; reactions: string[] }>) => void;
  setOnlineUsersCount?: (value: number) => void;
  onPublicViewExtrasRef?: MutableRefObject<(payload: PublicViewPayload) => void>;
};

export function useAdminEventSocket<TQuestion extends QuestionFormPatchable>(
  params: Omit<Params, "setQuestionForms"> & {
    setQuestionForms: Dispatch<SetStateAction<TQuestion[]>>;
  },
) {
  const {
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
    setProjectorBackground,
    setCloudQuestionColor,
    setCloudTagColors,
    setCloudTopTagColor,
    setCloudCorrectTagColor,
    setCloudDensity,
    setCloudTagPadding,
    setCloudSpiral,
    setCloudAnimationStrength,
    setVoteQuestionTextColor,
    setVoteOptionTextColor,
    setVoteOptionBorderColor,
    setVoteProgressTrackColor,
    setVoteProgressBarColor,
    setGeoPollMarkerColor,
    setGeoPollRegionFillIdle,
    setGeoPollRegionFillVoted,
    setGeoPollRegionStrokeIdle,
    setGeoPollRegionStrokeVoted,
    setGeoPollRegionHeatScale,
    setGeoPollScreenBackground,
    setBrandPrimaryColor,
    setBrandAccentColor,
    setBrandSurfaceColor,
    setBrandTextColor,
    setBrandInputTextColor,
    setBrandFontFamily,
    setBrandFontUrl,
    setBrandFontUrls,
    setProjectorQuestionFontFamily,
    setProjectorQuestionFontUrl,
    setProjectorQuestionFontUrls,
    setBrandLogoUrl,
    setBrandPlayerBackgroundImageUrl,
    setBrandPlayerBackgroundAnchor,
    setBrandProjectorBackgroundImageUrl,
    setBrandProjectorBackgroundAnchor,
    setBrandBodyBackgroundColor,
    setBrandTheme,
    setAppliedEventThemeName,
    setAppliedEventThemeKey,
    setSpeakerTileBackgroundColor,
    setSpeakerTileTextColor,
    setProgramTileBackgroundColor,
    setProgramTileTextColor,
    setPlayerVoteOptionTextColor,
    setPlayerVoteProgressTrackColor,
    setPlayerVoteProgressBarColor,
    setNetworkingProfileBackgroundColor,
    setNetworkingProfileTextColor,
    setNetworkingProjectorIconColor,
    setNetworkingNavIconColor,
    setProjectorJoinQrVisible,
    setProjectorBrowserZoom,
    setProjectorContentMaxWidthPx,
    setProjectorJoinQrOverlayVisible,
    setProjectorJoinQrText,
    setProjectorJoinQrTextColor,
    setProjectorJoinQrOverlaySizePx,
    setProjectorJoinQrOverlayInsetVerticalPx,
    setProjectorJoinQrOverlayInsetHorizontalPx,
    setProjectorJoinQrOverlayCorner,
    setShowFirstCorrectAnswerer,
    setFirstCorrectWinnersCount,
    setSpeakerQuestionsPayload,
    setReactionSession,
    setReactionsOverlayText,
    setReactionWidgets,
    setOnlineUsersCount,
    onPublicViewExtrasRef,
  } = params;

  const clearSocketListeners = useCallback(() => {
    socket.off("connect");
    socket.off("state:quiz");
    socket.off("error:message");
    socket.off("results:dashboard");
    socket.off("results:public:view");
    socket.off("speaker:questions:update");
    socket.off("quiz:online:count");
  }, []);

  const applyBrandingState = useCallback(
    (payload: PublicViewPayload) => {
      const view = normalizePublicViewState(payload);
      const nextBranding = toBrandingState(payload);
      setProjectorBackground(nextBranding.projectorBackground);
      setCloudQuestionColor(nextBranding.cloudQuestionColor);
      setCloudTagColors(nextBranding.cloudTagColors);
      setCloudTopTagColor(nextBranding.cloudTopTagColor);
      setCloudCorrectTagColor(nextBranding.cloudCorrectTagColor);
      setCloudDensity(nextBranding.cloudDensity);
      setCloudTagPadding(nextBranding.cloudTagPadding);
      setCloudSpiral(nextBranding.cloudSpiral);
      setCloudAnimationStrength(nextBranding.cloudAnimationStrength);
      setVoteQuestionTextColor(nextBranding.voteQuestionTextColor);
      setVoteOptionTextColor(nextBranding.voteOptionTextColor);
      setVoteOptionBorderColor(nextBranding.voteOptionBorderColor);
      setVoteProgressTrackColor(nextBranding.voteProgressTrackColor);
      setVoteProgressBarColor(nextBranding.voteProgressBarColor);
      setGeoPollMarkerColor(nextBranding.geoPollMarkerColor);
      setGeoPollRegionFillIdle(nextBranding.geoPollRegionFillIdle);
      setGeoPollRegionFillVoted(nextBranding.geoPollRegionFillVoted);
      setGeoPollRegionStrokeIdle(nextBranding.geoPollRegionStrokeIdle);
      setGeoPollRegionStrokeVoted(nextBranding.geoPollRegionStrokeVoted);
      setGeoPollRegionHeatScale(nextBranding.geoPollRegionHeatScale);
      setGeoPollScreenBackground(nextBranding.geoPollScreenBackground);
      setBrandPrimaryColor(nextBranding.brandPrimaryColor);
      setBrandAccentColor(nextBranding.brandAccentColor);
      setBrandSurfaceColor(nextBranding.brandSurfaceColor);
      setBrandTextColor(nextBranding.brandTextColor);
      setBrandInputTextColor(nextBranding.brandInputTextColor);
      setBrandFontFamily(nextBranding.brandFontFamily);
      setBrandFontUrl(nextBranding.brandFontUrl);
      setBrandFontUrls(view.brandFontUrls ?? []);
      setProjectorQuestionFontFamily(view.projectorQuestionFontFamily);
      setProjectorQuestionFontUrl(view.projectorQuestionFontUrl);
      setProjectorQuestionFontUrls(view.projectorQuestionFontUrls ?? []);
      setBrandLogoUrl(nextBranding.brandLogoUrl);
      setBrandPlayerBackgroundImageUrl(nextBranding.brandPlayerBackgroundImageUrl);
      setBrandPlayerBackgroundAnchor(nextBranding.brandPlayerBackgroundAnchor);
      setBrandProjectorBackgroundImageUrl(nextBranding.brandProjectorBackgroundImageUrl);
      setBrandProjectorBackgroundAnchor(nextBranding.brandProjectorBackgroundAnchor);
      setBrandBodyBackgroundColor(nextBranding.brandBodyBackgroundColor);
      setBrandTheme(nextBranding.brandTheme);
      if (setAppliedEventThemeName) {
        if (typeof view.appliedEventThemeName === "string" && view.appliedEventThemeName.trim()) {
          setAppliedEventThemeName(view.appliedEventThemeName.trim());
        } else {
          setAppliedEventThemeName(undefined);
        }
      }
      if (setAppliedEventThemeKey) {
        if (typeof view.appliedEventThemeKey === "string" && view.appliedEventThemeKey.trim()) {
          setAppliedEventThemeKey(view.appliedEventThemeKey.trim());
        } else {
          setAppliedEventThemeKey(undefined);
        }
      }
      setSpeakerTileBackgroundColor(view.speakerTileBackgroundColor);
      setSpeakerTileTextColor(view.speakerTileTextColor);
      setProgramTileBackgroundColor(view.programTileBackgroundColor);
      setProgramTileTextColor(view.programTileTextColor);
      setPlayerVoteOptionTextColor(nextBranding.playerVoteOptionTextColor);
      setPlayerVoteProgressTrackColor(nextBranding.playerVoteProgressTrackColor);
      setPlayerVoteProgressBarColor(nextBranding.playerVoteProgressBarColor);
      setNetworkingProfileBackgroundColor(nextBranding.networkingProfileBackgroundColor);
      setNetworkingProfileTextColor(nextBranding.networkingProfileTextColor);
      setNetworkingProjectorIconColor(nextBranding.networkingProjectorIconColor);
      setNetworkingNavIconColor(nextBranding.networkingNavIconColor);
      setProjectorJoinQrVisible(nextBranding.projectorJoinQrVisible);
      setProjectorBrowserZoom(nextBranding.projectorBrowserZoom);
      setProjectorContentMaxWidthPx(nextBranding.projectorContentMaxWidthPx);
      setProjectorJoinQrOverlayVisible(nextBranding.projectorJoinQrOverlayVisible);
      setProjectorJoinQrText(nextBranding.projectorJoinQrText);
      setProjectorJoinQrTextColor(nextBranding.projectorJoinQrTextColor);
      setProjectorJoinQrOverlaySizePx(nextBranding.projectorJoinQrOverlaySizePx);
      setProjectorJoinQrOverlayInsetVerticalPx(nextBranding.projectorJoinQrOverlayInsetVerticalPx);
      setProjectorJoinQrOverlayInsetHorizontalPx(
        nextBranding.projectorJoinQrOverlayInsetHorizontalPx,
      );
      setProjectorJoinQrOverlayCorner(nextBranding.projectorJoinQrOverlayCorner);
    },
    [
      setProjectorBackground,
      setCloudQuestionColor,
      setCloudTagColors,
      setCloudTopTagColor,
      setCloudCorrectTagColor,
      setCloudDensity,
      setCloudTagPadding,
      setCloudSpiral,
      setCloudAnimationStrength,
      setVoteQuestionTextColor,
      setVoteOptionTextColor,
      setVoteProgressTrackColor,
      setVoteProgressBarColor,
      setGeoPollMarkerColor,
      setGeoPollRegionFillIdle,
      setGeoPollRegionFillVoted,
      setGeoPollRegionStrokeIdle,
      setGeoPollRegionStrokeVoted,
      setGeoPollRegionHeatScale,
      setGeoPollScreenBackground,
      setBrandPrimaryColor,
      setBrandAccentColor,
      setBrandSurfaceColor,
      setBrandTextColor,
      setBrandInputTextColor,
      setBrandFontFamily,
      setBrandFontUrl,
      setBrandFontUrls,
      setProjectorQuestionFontFamily,
      setProjectorQuestionFontUrl,
      setProjectorQuestionFontUrls,
      setBrandLogoUrl,
      setBrandPlayerBackgroundImageUrl,
      setBrandPlayerBackgroundAnchor,
      setBrandProjectorBackgroundImageUrl,
      setBrandProjectorBackgroundAnchor,
      setBrandBodyBackgroundColor,
      setBrandTheme,
      setAppliedEventThemeName,
      setAppliedEventThemeKey,
      setSpeakerTileBackgroundColor,
      setSpeakerTileTextColor,
      setProgramTileBackgroundColor,
      setProgramTileTextColor,
      setPlayerVoteOptionTextColor,
      setPlayerVoteProgressTrackColor,
      setPlayerVoteProgressBarColor,
      setNetworkingProfileBackgroundColor,
      setNetworkingProfileTextColor,
      setNetworkingProjectorIconColor,
      setNetworkingNavIconColor,
      setProjectorJoinQrVisible,
      setProjectorBrowserZoom,
      setProjectorContentMaxWidthPx,
      setProjectorJoinQrText,
      setProjectorJoinQrTextColor,
      setProjectorJoinQrOverlaySizePx,
      setProjectorJoinQrOverlayInsetVerticalPx,
      setProjectorJoinQrOverlayInsetHorizontalPx,
      setProjectorJoinQrOverlayCorner,
    ],
  );

  const subscribeAdminChannels = useCallback(() => {
    socket.emit("results:subscribe", { slug: eventName, viewer: "admin" });
    socket.emit("speaker:questions:subscribe", { slug: eventName, viewer: "admin" });
    socket.emit("quiz:online:request");
  }, [eventName]);

  const setupSocketListeners = useCallback(() => {
    clearSocketListeners();
    if (!socket.connected) {
      socket.connect();
    }
    socket.on("connect", () => {
      subscribeAdminChannels();
    });
    if (socket.connected) {
      subscribeAdminChannels();
    }
    socket.on("state:quiz", (state: ActiveState) => {
      if (state.activeQuestion?.id) setQuestionId(state.activeQuestion.id);
      if (setReactionSession) {
        setReactionSession(state.reactionSession ?? null);
      }
      const activeIds = new Set<string>(
        Array.isArray(state.activeQuestions)
          ? state.activeQuestions.map((q) => q.id)
          : state.activeQuestion?.id
            ? [state.activeQuestion.id]
            : [],
      );
      setQuestionForms((prev) =>
        prev.map((q) => ({
          ...q,
          isActive: !!q.id && activeIds.has(q.id),
        })),
      );
    });
    socket.on("error:message", (evt: unknown) => setMessage(parseSocketErrorMessage(evt)));
    socket.on(
      "results:dashboard",
      (payload: {
        perQuestion: QuestionResult[];
        leaderboard: LeaderboardItem[];
        leaderboardsBySubQuiz: SubQuizLeaderboardPayload[];
      }) => {
        setQuestionResults(payload.perQuestion);
        setLeaderboard(payload.leaderboard);
        setLeaderboardsBySubQuiz(payload.leaderboardsBySubQuiz);
      },
    );
    socket.on("results:public:view", (payload: PublicViewPayload) => {
      recordServerPublicView({
        mode: payload.mode,
        questionId: payload.questionId,
        questionRevealStage: payload.questionRevealStage,
        showFirstCorrectAnswerer: payload.showFirstCorrectAnswerer,
        showVoteCount: payload.showVoteCount,
        geoPollShowAnswerList: payload.geoPollShowAnswerList,
        geoPollRegionHeatEnabled: payload.geoPollRegionHeatEnabled,
        showQuestionTitle: payload.showQuestionTitle,
        leaderboardSubQuizId: payload.leaderboardSubQuizId,
        highlightedLeadersCount: payload.highlightedLeadersCount,
      });
      const view = normalizePublicViewState(payload);
      setPublicViewMode(view.mode);
      setPublicViewQuestionId(view.questionId);
      if (setPublicDebateCompareQuestionId) {
        setPublicDebateCompareQuestionId(view.debateCompareQuestionId);
      }
      setQuestionRevealStage(view.questionRevealStage);
      setShowFirstCorrectAnswerer(view.showFirstCorrectAnswerer);
      setFirstCorrectWinnersCount(view.firstCorrectWinnersCount);
      if (typeof payload.highlightedLeadersCount === "number") {
        setHighlightedLeadersCount(payload.highlightedLeadersCount);
      }
      setQuestionForms((prev) => patchQuestionsFromPublicView(prev, payload));
      applyBrandingState(payload);
      if (typeof view.reactionsOverlayText === "string" && setReactionsOverlayText) {
        setReactionsOverlayText(view.reactionsOverlayText);
      }
      if (Array.isArray(payload.reactionsWidgets) && setReactionWidgets) {
        setReactionWidgets(
          payload.reactionsWidgets
            .filter((item) => item && typeof item.id === "string" && Array.isArray(item.reactions))
            .map((item) => ({
              id: item.id,
              title: typeof item.title === "string" ? item.title : "",
              reactions: item.reactions.filter(
                (reaction): reaction is string => typeof reaction === "string",
              ),
            })),
        );
      }
      onPublicViewExtrasRef?.current?.(payload);
    });
    socket.on("speaker:questions:update", (payload: SpeakerQuestionsPayload) => {
      setSpeakerQuestionsPayload(payload);
    });
    socket.on("quiz:online:count", (payload: { count?: number }) => {
      if (!setOnlineUsersCount) return;
      const count = typeof payload?.count === "number" ? payload.count : 0;
      setOnlineUsersCount(Math.max(0, Math.trunc(count)));
    });
  }, [
    applyBrandingState,
    clearSocketListeners,
    subscribeAdminChannels,
    eventName,
    setHighlightedLeadersCount,
    setLeaderboard,
    setLeaderboardsBySubQuiz,
    setMessage,
    setPublicViewMode,
    setPublicViewQuestionId,
    setQuestionRevealStage,
    setQuestionForms,
    setQuestionId,
    setQuestionResults,
    setShowFirstCorrectAnswerer,
    setFirstCorrectWinnersCount,
    setSpeakerQuestionsPayload,
    setReactionSession,
    setReactionsOverlayText,
    setReactionWidgets,
    setOnlineUsersCount,
    onPublicViewExtrasRef,
  ]);

  return { setupSocketListeners, clearSocketListeners };
}
