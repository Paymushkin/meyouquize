import {
  sanitizeBrandBackgroundAnchor,
  sanitizeBrandThemeId,
  sanitizeBannerLinkUrl,
  sanitizeExternalHttpUrl,
  DEFAULT_BRAND_PLAYER_BACKGROUND_ANCHOR,
  DEFAULT_BRAND_PROJECTOR_BACKGROUND_ANCHOR,
  type BrandBackgroundAnchor,
  type BrandThemeId,
  type ReportModuleId,
} from "@meyouquize/shared";
import { useCallback } from "react";
import {
  emitAdminPublicViewSet,
  emitAdminPublicViewPatch,
} from "../features/publicView/emitAdminPublicViewSet";
import type {
  CloudWordCount,
  PublicBanner,
  PublicViewMode,
  PublicViewSetPatch,
} from "../publicViewContract";
import type { ReactionWidget } from "../components/admin/AdminReactionsSection";
import {
  randomizerNamesTextForPublicView,
  type RandomizerHistoryEntry,
  type RandomizerListMode,
  type RandomizerMode,
} from "../features/randomizer/randomizerLogic";
import { filterPublicViewSetEmitPayload } from "../features/publicView/filterPublicViewSetEmitPayload";

type QuestionViewState = {
  id?: string;
  showVoteCount?: boolean;
  geoPollShowAnswerList?: boolean;
  geoPollRegionHeatEnabled?: boolean;
  showCorrectOption?: boolean;
  showQuestionTitle?: boolean;
  hiddenTagTexts?: string[];
  injectedTagWords?: CloudWordCount[];
  tagCountOverrides?: CloudWordCount[];
};

function playerBannersForEmit(banners: PublicBanner[]): PublicBanner[] {
  return banners
    .map((item) => ({
      ...item,
      linkUrl: sanitizeBannerLinkUrl(item.linkUrl),
    }))
    .filter((item) => {
      if (!item.id || !item.linkUrl) return false;
      if (item.visualStyle === "tile") return Boolean(item.text?.trim());
      return Boolean(item.backgroundUrl);
    });
}

/** Явное значение из patch, в т.ч. `""` для сброса (в отличие от `??`). */
function patchStringField(
  patch: PublicViewSetPatch,
  key: keyof PublicViewSetPatch,
  current: string,
): string {
  if (!Object.prototype.hasOwnProperty.call(patch, key)) return current;
  const value = patch[key];
  return typeof value === "string" ? value : current;
}

function patchOptionalStringField(
  patch: PublicViewSetPatch,
  key: "appliedEventThemeName" | "appliedEventThemeKey",
  current: string | undefined,
): string | undefined {
  if (!Object.prototype.hasOwnProperty.call(patch, key)) return current;
  const value = patch[key];
  return typeof value === "string" ? value : undefined;
}

type UsePublicViewEmitterParams = {
  quizId: string;
  publicViewMode: PublicViewMode;
  publicViewQuestionId?: string;
  questionRevealStage: "options" | "results";
  highlightedLeadersCount: number;
  /** Сабквиз для режима leaderboard на проекторе (из вкладки «Результаты»). */
  resultsLeaderboardSubQuizId: string;
  questionForms: QuestionViewState[];
  projectorBackground: string;
  cloudQuestionColor: string;
  cloudTagColors: string[];
  cloudTopTagColor: string;
  cloudCorrectTagColor: string;
  cloudDensity: number;
  cloudTagPadding: number;
  cloudSpiral: "archimedean" | "rectangular";
  cloudAnimationStrength: number;
  voteQuestionTextColor: string;
  voteOptionTextColor: string;
  voteOptionBorderColor: string;
  voteProgressTrackColor: string;
  voteProgressBarColor: string;
  geoPollMarkerColor: string;
  geoPollRegionFillIdle: string;
  geoPollRegionFillVoted: string;
  geoPollRegionStrokeIdle: string;
  geoPollRegionStrokeVoted: string;
  geoPollRegionHeatScale: import("@meyouquize/shared").GeoPollRegionHeatScale;
  geoPollScreenBackground: string;
  showFirstCorrectAnswerer: boolean;
  firstCorrectWinnersCount: number;
  showEventTitleOnPlayer: boolean;
  playerAutoJoinRandomNickname: boolean;
  playerBanners: PublicBanner[];
  speakerTileText: string;
  speakerTileBackgroundColor: string;
  speakerTileTextColor: string;
  speakerTileVisible: boolean;
  speakerQuestionsEnabled: boolean;
  programTileText: string;
  programTileBackgroundColor: string;
  programTileTextColor: string;
  programTileLinkUrl: string;
  programTileVisible: boolean;
  photoWallTileVisible: boolean;
  videoWallTileVisible: boolean;
  videoWallTileCoverUrl: string;
  videoWallProjectorShowHorizontal: boolean;
  videoWallProjectorShowVertical: boolean;
  videoWallProjectorMaxVideos: number;
  videoWallProjectorActiveSeconds: number;
  videoWallProjectorFreezeSeconds: number;
  playerQuizResultsTileVisible: boolean;
  playerQuizResultsTileText: string;
  playerQuizResultsTileBackgroundColor: string;
  playerQuizResultsTileTextColor: string;
  playerQuizResultsSubQuizId: string;
  playerQuizResultsSubQuizIds: string[];
  playerTilesOrder: string[];
  playerTilesGridColumns: 2 | 3;
  reactionsOverlayText: string;
  reactionsWidgets: ReactionWidget[];
  playerVisibleResultQuestionIds: string[];
  playerVisibleDebateSeriesIds: string[];
  debateSeriesShowRounds: boolean;
  playerVoteOptionTextColor: string;
  playerVoteProgressTrackColor: string;
  playerVoteProgressBarColor: string;
  networkingProfileBackgroundColor: string;
  networkingProfileTextColor: string;
  networkingProjectorIconColor: string;
  networkingNavIconColor: string;
  randomizerMode: RandomizerMode;
  randomizerListMode: RandomizerListMode;
  randomizerTitle: string;
  randomizerNamesText: string;
  randomizerMinNumber: number;
  randomizerMaxNumber: number;
  randomizerWinnersCount: number;
  randomizerExcludeWinners: boolean;
  randomizerSelectedWinners: string[];
  randomizerCurrentWinners: string[];
  randomizerAnimationPool: string[];
  randomizerHistory: RandomizerHistoryEntry[];
  randomizerRunId: number;
  photoWallBaseUrl: string;
  photoWallImageCount: number;
  photoWallImageExt: import("@meyouquize/shared").PhotoWallImageExt;
  photoWallGridColumns: number;
  photoWallAnimate: boolean;
  photoWallKenBurns: boolean;
  videoWallHorizontalItems: import("@meyouquize/shared").VideoWallItem[];
  videoWallHorizontalPosterUrl: string;
  videoWallVerticalItems: import("@meyouquize/shared").VideoWallItem[];
  videoWallVerticalPosterUrl: string;
  reportTitle: string;
  reportModules: ReportModuleId[];
  reportVoteQuestionIds: string[];
  reportQuizQuestionIds: string[];
  reportQuizSubQuizIds: string[];
  reportSubQuizHideParticipantTableIds: string[];
  reportRandomizerRunIds: string[];
  reportReactionsWidgetIds: string[];
  reportSpeakerQuestionIds: string[];
  reportFeedbackFormIds: string[];
  reportPublished: boolean;
  brandPrimaryColor: string;
  brandAccentColor: string;
  brandSurfaceColor: string;
  brandTextColor: string;
  brandInputTextColor: string;
  brandFontFamily: string;
  brandFontUrl: string;
  brandFontUrls: string[];
  projectorQuestionFontFamily: string;
  projectorQuestionFontUrl: string;
  projectorQuestionFontUrls: string[];
  brandLogoUrl: string;
  brandPlayerBackgroundImageUrl: string;
  brandPlayerBackgroundAnchor: BrandBackgroundAnchor;
  brandProjectorBackgroundImageUrl: string;
  brandProjectorBackgroundAnchor: BrandBackgroundAnchor;
  brandBodyBackgroundColor: string;
  brandTheme: BrandThemeId;
  appliedEventThemeName?: string;
  appliedEventThemeKey?: string;
  projectorJoinQrVisible: boolean;
  projectorBrowserZoom: number;
  projectorContentMaxWidthPx: number;
  projectorJoinQrOverlayVisible: boolean;
  projectorJoinQrText: string;
  projectorJoinQrTextColor: string;
  projectorJoinQrOverlaySizePx: number;
  projectorJoinQrOverlayInsetVerticalPx: number;
  projectorJoinQrOverlayInsetHorizontalPx: number;
  projectorJoinQrOverlayCorner: import("@meyouquize/shared").ProjectorJoinQrOverlayCorner;
};

export function usePublicViewEmitter(params: UsePublicViewEmitterParams) {
  const {
    quizId,
    publicViewMode,
    publicViewQuestionId,
    questionRevealStage,
    highlightedLeadersCount,
    resultsLeaderboardSubQuizId,
    questionForms,
    projectorBackground,
    cloudQuestionColor,
    cloudTagColors,
    cloudTopTagColor,
    cloudCorrectTagColor,
    cloudDensity,
    cloudTagPadding,
    cloudSpiral,
    cloudAnimationStrength,
    voteQuestionTextColor,
    voteOptionTextColor,
    voteOptionBorderColor,
    voteProgressTrackColor,
    voteProgressBarColor,
    geoPollMarkerColor,
    geoPollRegionFillIdle,
    geoPollRegionFillVoted,
    geoPollRegionStrokeIdle,
    geoPollRegionStrokeVoted,
    geoPollRegionHeatScale,
    geoPollScreenBackground,
    showFirstCorrectAnswerer,
    firstCorrectWinnersCount,
    showEventTitleOnPlayer,
    playerAutoJoinRandomNickname,
    playerBanners,
    speakerTileText,
    speakerTileBackgroundColor,
    speakerTileTextColor,
    speakerTileVisible,
    speakerQuestionsEnabled,
    programTileText,
    programTileBackgroundColor,
    programTileTextColor,
    programTileLinkUrl,
    programTileVisible,
    photoWallTileVisible,
    videoWallTileVisible,
    playerQuizResultsTileVisible,
    playerQuizResultsTileText,
    playerQuizResultsTileBackgroundColor,
    playerQuizResultsTileTextColor,
    playerQuizResultsSubQuizId,
    playerQuizResultsSubQuizIds,
    playerTilesOrder,
    playerTilesGridColumns,
    reactionsOverlayText,
    reactionsWidgets,
    playerVisibleResultQuestionIds,
    playerVisibleDebateSeriesIds,
    debateSeriesShowRounds,
    playerVoteOptionTextColor,
    playerVoteProgressTrackColor,
    playerVoteProgressBarColor,
    networkingProfileBackgroundColor,
    networkingProfileTextColor,
    networkingProjectorIconColor,
    networkingNavIconColor,
    randomizerMode,
    randomizerListMode,
    randomizerTitle,
    randomizerNamesText,
    randomizerMinNumber,
    randomizerMaxNumber,
    randomizerWinnersCount,
    randomizerExcludeWinners,
    randomizerSelectedWinners,
    randomizerCurrentWinners,
    randomizerAnimationPool,
    randomizerHistory,
    randomizerRunId,
    photoWallBaseUrl,
    photoWallImageCount,
    photoWallImageExt,
    photoWallGridColumns,
    photoWallAnimate,
    photoWallKenBurns,
    videoWallHorizontalItems,
    videoWallHorizontalPosterUrl,
    videoWallVerticalItems,
    videoWallVerticalPosterUrl,
    videoWallTileCoverUrl,
    videoWallProjectorShowHorizontal,
    videoWallProjectorShowVertical,
    videoWallProjectorMaxVideos,
    videoWallProjectorActiveSeconds,
    videoWallProjectorFreezeSeconds,
    reportTitle,
    reportModules,
    reportVoteQuestionIds,
    reportQuizQuestionIds,
    reportQuizSubQuizIds,
    reportSubQuizHideParticipantTableIds,
    reportRandomizerRunIds,
    reportReactionsWidgetIds,
    reportSpeakerQuestionIds,
    reportFeedbackFormIds,
    reportPublished,
    brandPrimaryColor,
    brandAccentColor,
    brandSurfaceColor,
    brandTextColor,
    brandInputTextColor,
    brandFontFamily,
    brandFontUrl,
    brandFontUrls,
    projectorQuestionFontFamily,
    projectorQuestionFontUrl,
    projectorQuestionFontUrls,
    brandLogoUrl,
    brandPlayerBackgroundImageUrl,
    brandPlayerBackgroundAnchor,
    brandProjectorBackgroundImageUrl,
    brandProjectorBackgroundAnchor,
    brandBodyBackgroundColor,
    brandTheme,
    appliedEventThemeName,
    appliedEventThemeKey,
    projectorJoinQrVisible,
    projectorBrowserZoom,
    projectorContentMaxWidthPx,
    projectorJoinQrOverlayVisible,
    projectorJoinQrText,
    projectorJoinQrTextColor,
    projectorJoinQrOverlaySizePx,
    projectorJoinQrOverlayInsetVerticalPx,
    projectorJoinQrOverlayInsetHorizontalPx,
    projectorJoinQrOverlayCorner,
  } = params;

  const getQuestionViewState = useCallback(
    (questionId: string | undefined) => {
      const question = questionForms.find((q) => q.id === questionId);
      return {
        showVoteCount: question?.showVoteCount ?? false,
        geoPollShowAnswerList: question?.geoPollShowAnswerList ?? true,
        geoPollRegionHeatEnabled: question?.geoPollRegionHeatEnabled ?? false,
        showCorrectOption: question?.showCorrectOption ?? false,
        showQuestionTitle: question?.showQuestionTitle ?? true,
        hiddenTagTexts: question?.hiddenTagTexts ?? [],
        injectedTagWords: question?.injectedTagWords ?? [],
        tagCountOverrides: question?.tagCountOverrides ?? [],
      };
    },
    [questionForms],
  );

  const emitPublicViewSet = useCallback(
    (patch: PublicViewSetPatch = {}) => {
      if (!quizId) return;
      const nextMode = patch.mode ?? publicViewMode;
      const nextQuestionId =
        nextMode === "question" || nextMode === "debate_series"
          ? (patch.questionId ?? publicViewQuestionId)
          : undefined;
      const nextDebateCompareQuestionId =
        nextMode === "debate_compare" ? (patch.debateCompareQuestionId ?? undefined) : undefined;
      const nextDebateSeriesId =
        nextMode === "debate_series" ? (patch.debateSeriesId ?? undefined) : undefined;
      const nextDebateSeriesView =
        nextMode === "debate_series"
          ? patch.debateSeriesView === "round"
            ? "round"
            : "cumulative"
          : undefined;
      const nextDebateSeriesQuestionIds =
        nextMode === "debate_series" && Array.isArray(patch.debateSeriesQuestionIds)
          ? patch.debateSeriesQuestionIds
          : undefined;
      const questionState = getQuestionViewState(nextQuestionId);
      const leaderboardSubQuizIdRaw =
        patch.leaderboardSubQuizId !== undefined
          ? patch.leaderboardSubQuizId
          : nextMode === "leaderboard"
            ? resultsLeaderboardSubQuizId
            : undefined;
      const leaderboardSubQuizIdForEmit =
        leaderboardSubQuizIdRaw !== undefined ? String(leaderboardSubQuizIdRaw).trim() : "";
      const nextAppliedEventThemeName = patchOptionalStringField(
        patch,
        "appliedEventThemeName",
        appliedEventThemeName,
      );
      const nextAppliedEventThemeKey = patchOptionalStringField(
        patch,
        "appliedEventThemeKey",
        appliedEventThemeKey,
      );
      const nextPayload = {
        quizId,
        mode: nextMode,
        questionId: nextQuestionId,
        ...(nextDebateCompareQuestionId
          ? { debateCompareQuestionId: nextDebateCompareQuestionId }
          : {}),
        ...(nextDebateSeriesId ? { debateSeriesId: nextDebateSeriesId } : {}),
        ...(nextDebateSeriesView ? { debateSeriesView: nextDebateSeriesView } : {}),
        ...(nextDebateSeriesQuestionIds && nextDebateSeriesQuestionIds.length > 0
          ? { debateSeriesQuestionIds: nextDebateSeriesQuestionIds }
          : {}),
        questionRevealStage: patch.questionRevealStage ?? questionRevealStage,
        highlightedLeadersCount: patch.highlightedLeadersCount ?? highlightedLeadersCount,
        ...(nextMode === "leaderboard" && leaderboardSubQuizIdForEmit
          ? { leaderboardSubQuizId: leaderboardSubQuizIdForEmit }
          : patch.leaderboardSubQuizId !== undefined
            ? { leaderboardSubQuizId: leaderboardSubQuizIdForEmit }
            : {}),
        showVoteCount: patch.showVoteCount ?? questionState.showVoteCount,
        geoPollShowAnswerList: patch.geoPollShowAnswerList ?? questionState.geoPollShowAnswerList,
        geoPollRegionHeatEnabled:
          patch.geoPollRegionHeatEnabled ?? questionState.geoPollRegionHeatEnabled,
        showCorrectOption: patch.showCorrectOption ?? questionState.showCorrectOption,
        showQuestionTitle: patch.showQuestionTitle ?? questionState.showQuestionTitle,
        hiddenTagTexts: patch.hiddenTagTexts ?? questionState.hiddenTagTexts,
        injectedTagWords: patch.injectedTagWords ?? questionState.injectedTagWords,
        tagCountOverrides: patch.tagCountOverrides ?? questionState.tagCountOverrides,
        projectorBackground: patch.projectorBackground ?? projectorBackground,
        cloudQuestionColor: patch.cloudQuestionColor ?? cloudQuestionColor,
        cloudTagColors: patch.cloudTagColors ?? cloudTagColors,
        cloudTopTagColor: patch.cloudTopTagColor ?? cloudTopTagColor,
        cloudCorrectTagColor: patch.cloudCorrectTagColor ?? cloudCorrectTagColor,
        cloudDensity: patch.cloudDensity ?? cloudDensity,
        cloudTagPadding: patch.cloudTagPadding ?? cloudTagPadding,
        cloudSpiral: patch.cloudSpiral ?? cloudSpiral,
        cloudAnimationStrength: patch.cloudAnimationStrength ?? cloudAnimationStrength,
        voteQuestionTextColor: patch.voteQuestionTextColor ?? voteQuestionTextColor,
        voteOptionTextColor: patch.voteOptionTextColor ?? voteOptionTextColor,
        voteOptionBorderColor: patch.voteOptionBorderColor ?? voteOptionBorderColor,
        voteProgressTrackColor: patch.voteProgressTrackColor ?? voteProgressTrackColor,
        voteProgressBarColor: patch.voteProgressBarColor ?? voteProgressBarColor,
        geoPollMarkerColor: patch.geoPollMarkerColor ?? geoPollMarkerColor,
        geoPollRegionFillIdle: patch.geoPollRegionFillIdle ?? geoPollRegionFillIdle,
        geoPollRegionFillVoted: patch.geoPollRegionFillVoted ?? geoPollRegionFillVoted,
        geoPollRegionStrokeIdle: patch.geoPollRegionStrokeIdle ?? geoPollRegionStrokeIdle,
        geoPollRegionStrokeVoted: patch.geoPollRegionStrokeVoted ?? geoPollRegionStrokeVoted,
        geoPollRegionHeatScale: patch.geoPollRegionHeatScale ?? geoPollRegionHeatScale,
        geoPollScreenBackground: patch.geoPollScreenBackground ?? geoPollScreenBackground,
        showFirstCorrectAnswerer: patch.showFirstCorrectAnswerer ?? showFirstCorrectAnswerer,
        firstCorrectWinnersCount: patch.firstCorrectWinnersCount ?? firstCorrectWinnersCount,
        showEventTitleOnPlayer: patch.showEventTitleOnPlayer ?? showEventTitleOnPlayer,
        playerAutoJoinRandomNickname:
          patch.playerAutoJoinRandomNickname ?? playerAutoJoinRandomNickname,
        playerBanners: playerBannersForEmit(patch.playerBanners ?? playerBanners),
        speakerTileText: patch.speakerTileText ?? speakerTileText,
        speakerTileBackgroundColor: patch.speakerTileBackgroundColor ?? speakerTileBackgroundColor,
        speakerTileTextColor: patch.speakerTileTextColor ?? speakerTileTextColor,
        speakerTileVisible: patch.speakerTileVisible ?? speakerTileVisible,
        speakerQuestionsEnabled: patch.speakerQuestionsEnabled ?? speakerQuestionsEnabled,
        programTileText: patch.programTileText ?? programTileText,
        programTileBackgroundColor: patch.programTileBackgroundColor ?? programTileBackgroundColor,
        programTileTextColor: patch.programTileTextColor ?? programTileTextColor,
        programTileLinkUrl: sanitizeExternalHttpUrl(patch.programTileLinkUrl ?? programTileLinkUrl),
        programTileVisible: patch.programTileVisible ?? programTileVisible,
        photoWallTileVisible: patch.photoWallTileVisible ?? photoWallTileVisible,
        videoWallTileVisible: patch.videoWallTileVisible ?? videoWallTileVisible,
        videoWallTileCoverUrl: patch.videoWallTileCoverUrl ?? videoWallTileCoverUrl,
        videoWallProjectorShowHorizontal:
          patch.videoWallProjectorShowHorizontal ?? videoWallProjectorShowHorizontal,
        videoWallProjectorShowVertical:
          patch.videoWallProjectorShowVertical ?? videoWallProjectorShowVertical,
        videoWallProjectorMaxVideos:
          patch.videoWallProjectorMaxVideos ?? videoWallProjectorMaxVideos,
        videoWallProjectorActiveSeconds:
          patch.videoWallProjectorActiveSeconds ?? videoWallProjectorActiveSeconds,
        videoWallProjectorFreezeSeconds:
          patch.videoWallProjectorFreezeSeconds ?? videoWallProjectorFreezeSeconds,
        playerQuizResultsTileVisible:
          patch.playerQuizResultsTileVisible ?? playerQuizResultsTileVisible,
        playerQuizResultsTileText: patch.playerQuizResultsTileText ?? playerQuizResultsTileText,
        playerQuizResultsTileBackgroundColor:
          patch.playerQuizResultsTileBackgroundColor ?? playerQuizResultsTileBackgroundColor,
        playerQuizResultsTileTextColor:
          patch.playerQuizResultsTileTextColor ?? playerQuizResultsTileTextColor,
        playerQuizResultsSubQuizId: patch.playerQuizResultsSubQuizId ?? playerQuizResultsSubQuizId,
        playerQuizResultsSubQuizIds:
          patch.playerQuizResultsSubQuizIds ?? playerQuizResultsSubQuizIds,
        playerTilesOrder: patch.playerTilesOrder ?? playerTilesOrder,
        playerTilesGridColumns: patch.playerTilesGridColumns ?? playerTilesGridColumns,
        reactionsOverlayText: patch.reactionsOverlayText ?? reactionsOverlayText,
        reactionsWidgets: patch.reactionsWidgets ?? reactionsWidgets,
        playerVisibleResultQuestionIds:
          patch.playerVisibleResultQuestionIds ?? playerVisibleResultQuestionIds,
        playerVisibleDebateSeriesIds:
          patch.playerVisibleDebateSeriesIds ?? playerVisibleDebateSeriesIds,
        debateSeriesShowRounds: patch.debateSeriesShowRounds ?? debateSeriesShowRounds,
        playerVoteOptionTextColor: patch.playerVoteOptionTextColor ?? playerVoteOptionTextColor,
        playerVoteProgressTrackColor:
          patch.playerVoteProgressTrackColor ?? playerVoteProgressTrackColor,
        playerVoteProgressBarColor: patch.playerVoteProgressBarColor ?? playerVoteProgressBarColor,
        networkingProfileBackgroundColor:
          patch.networkingProfileBackgroundColor ?? networkingProfileBackgroundColor,
        networkingProfileTextColor: patch.networkingProfileTextColor ?? networkingProfileTextColor,
        networkingProjectorIconColor:
          patch.networkingProjectorIconColor ?? networkingProjectorIconColor,
        networkingNavIconColor: patch.networkingNavIconColor ?? networkingNavIconColor,
        randomizerMode: patch.randomizerMode ?? randomizerMode,
        randomizerListMode: patch.randomizerListMode ?? randomizerListMode,
        randomizerTitle: patch.randomizerTitle ?? randomizerTitle,
        randomizerNamesText: randomizerNamesTextForPublicView(
          patch.randomizerListMode ?? randomizerListMode,
          patch.randomizerNamesText ?? randomizerNamesText,
        ),
        randomizerMinNumber: patch.randomizerMinNumber ?? randomizerMinNumber,
        randomizerMaxNumber: patch.randomizerMaxNumber ?? randomizerMaxNumber,
        randomizerWinnersCount: patch.randomizerWinnersCount ?? randomizerWinnersCount,
        randomizerExcludeWinners: patch.randomizerExcludeWinners ?? randomizerExcludeWinners,
        randomizerSelectedWinners: patch.randomizerSelectedWinners ?? randomizerSelectedWinners,
        randomizerCurrentWinners: patch.randomizerCurrentWinners ?? randomizerCurrentWinners,
        randomizerAnimationPool: patch.randomizerAnimationPool ?? randomizerAnimationPool,
        randomizerHistory: patch.randomizerHistory ?? randomizerHistory,
        randomizerRunId: patch.randomizerRunId ?? randomizerRunId,
        photoWallBaseUrl: patch.photoWallBaseUrl ?? photoWallBaseUrl,
        photoWallImageCount: patch.photoWallImageCount ?? photoWallImageCount,
        photoWallImageExt: patch.photoWallImageExt ?? photoWallImageExt,
        photoWallGridColumns: patch.photoWallGridColumns ?? photoWallGridColumns,
        photoWallAnimate: patch.photoWallAnimate ?? photoWallAnimate,
        photoWallKenBurns: patch.photoWallKenBurns ?? photoWallKenBurns,
        videoWallHorizontalItems: patch.videoWallHorizontalItems ?? videoWallHorizontalItems,
        videoWallHorizontalPosterUrl:
          patch.videoWallHorizontalPosterUrl ?? videoWallHorizontalPosterUrl,
        videoWallVerticalItems: patch.videoWallVerticalItems ?? videoWallVerticalItems,
        videoWallVerticalPosterUrl: patch.videoWallVerticalPosterUrl ?? videoWallVerticalPosterUrl,
        reportTitle: patch.reportTitle ?? reportTitle,
        reportModules: patch.reportModules ?? reportModules,
        reportVoteQuestionIds: patch.reportVoteQuestionIds ?? reportVoteQuestionIds,
        reportQuizQuestionIds: patch.reportQuizQuestionIds ?? reportQuizQuestionIds,
        reportQuizSubQuizIds: patch.reportQuizSubQuizIds ?? reportQuizSubQuizIds,
        reportSubQuizHideParticipantTableIds:
          patch.reportSubQuizHideParticipantTableIds ?? reportSubQuizHideParticipantTableIds,
        reportRandomizerRunIds: patch.reportRandomizerRunIds ?? reportRandomizerRunIds,
        reportReactionsWidgetIds: patch.reportReactionsWidgetIds ?? reportReactionsWidgetIds,
        reportSpeakerQuestionIds: patch.reportSpeakerQuestionIds ?? reportSpeakerQuestionIds,
        reportFeedbackFormIds: patch.reportFeedbackFormIds ?? reportFeedbackFormIds,
        reportPublished: patch.reportPublished ?? reportPublished,
        brandPrimaryColor: patch.brandPrimaryColor ?? brandPrimaryColor,
        brandAccentColor: patch.brandAccentColor ?? brandAccentColor,
        brandSurfaceColor: patch.brandSurfaceColor ?? brandSurfaceColor,
        brandTextColor: patch.brandTextColor ?? brandTextColor,
        brandInputTextColor: patch.brandInputTextColor ?? brandInputTextColor,
        brandFontFamily: patchStringField(patch, "brandFontFamily", brandFontFamily),
        brandFontUrl: patchStringField(patch, "brandFontUrl", brandFontUrl),
        brandFontUrls: patch.brandFontUrls ?? brandFontUrls,
        projectorQuestionFontFamily: patchStringField(
          patch,
          "projectorQuestionFontFamily",
          projectorQuestionFontFamily,
        ),
        projectorQuestionFontUrl: patchStringField(
          patch,
          "projectorQuestionFontUrl",
          projectorQuestionFontUrl,
        ),
        projectorQuestionFontUrls: patch.projectorQuestionFontUrls ?? projectorQuestionFontUrls,
        brandLogoUrl: patchStringField(patch, "brandLogoUrl", brandLogoUrl),
        brandPlayerBackgroundImageUrl: patchStringField(
          patch,
          "brandPlayerBackgroundImageUrl",
          brandPlayerBackgroundImageUrl,
        ),
        brandPlayerBackgroundAnchor: sanitizeBrandBackgroundAnchor(
          patch.brandPlayerBackgroundAnchor ?? brandPlayerBackgroundAnchor,
          DEFAULT_BRAND_PLAYER_BACKGROUND_ANCHOR,
        ),
        brandProjectorBackgroundImageUrl: patchStringField(
          patch,
          "brandProjectorBackgroundImageUrl",
          brandProjectorBackgroundImageUrl,
        ),
        brandProjectorBackgroundAnchor: sanitizeBrandBackgroundAnchor(
          patch.brandProjectorBackgroundAnchor ?? brandProjectorBackgroundAnchor,
          DEFAULT_BRAND_PROJECTOR_BACKGROUND_ANCHOR,
        ),
        brandBodyBackgroundColor: patchStringField(
          patch,
          "brandBodyBackgroundColor",
          brandBodyBackgroundColor,
        ),
        brandTheme:
          patch.brandTheme !== undefined ? sanitizeBrandThemeId(patch.brandTheme) : brandTheme,
        ...(nextAppliedEventThemeName !== undefined
          ? { appliedEventThemeName: nextAppliedEventThemeName }
          : {}),
        ...(nextAppliedEventThemeKey !== undefined
          ? { appliedEventThemeKey: nextAppliedEventThemeKey }
          : {}),
        projectorJoinQrVisible: patch.projectorJoinQrVisible ?? projectorJoinQrVisible,
        projectorBrowserZoom: patch.projectorBrowserZoom ?? projectorBrowserZoom,
        projectorContentMaxWidthPx: patch.projectorContentMaxWidthPx ?? projectorContentMaxWidthPx,
        projectorJoinQrOverlayVisible:
          patch.projectorJoinQrOverlayVisible ?? projectorJoinQrOverlayVisible,
        projectorJoinQrText: patch.projectorJoinQrText ?? projectorJoinQrText,
        projectorJoinQrTextColor: patch.projectorJoinQrTextColor ?? projectorJoinQrTextColor,
        projectorJoinQrOverlaySizePx:
          patch.projectorJoinQrOverlaySizePx ?? projectorJoinQrOverlaySizePx,
        projectorJoinQrOverlayInsetVerticalPx:
          patch.projectorJoinQrOverlayInsetVerticalPx ?? projectorJoinQrOverlayInsetVerticalPx,
        projectorJoinQrOverlayInsetHorizontalPx:
          patch.projectorJoinQrOverlayInsetHorizontalPx ?? projectorJoinQrOverlayInsetHorizontalPx,
        projectorJoinQrOverlayCorner:
          patch.projectorJoinQrOverlayCorner ?? projectorJoinQrOverlayCorner,
      };
      emitAdminPublicViewSet(filterPublicViewSetEmitPayload(patch, nextPayload));
    },
    [
      cloudAnimationStrength,
      cloudDensity,
      cloudQuestionColor,
      cloudSpiral,
      cloudTagColors,
      cloudTagPadding,
      getQuestionViewState,
      highlightedLeadersCount,
      resultsLeaderboardSubQuizId,
      projectorBackground,
      publicViewMode,
      publicViewQuestionId,
      questionRevealStage,
      quizId,
      cloudTopTagColor,
      cloudCorrectTagColor,
      voteQuestionTextColor,
      voteOptionTextColor,
      voteOptionBorderColor,
      voteProgressTrackColor,
      voteProgressBarColor,
      geoPollMarkerColor,
      geoPollRegionFillIdle,
      geoPollRegionFillVoted,
      geoPollRegionStrokeIdle,
      geoPollRegionStrokeVoted,
      geoPollRegionHeatScale,
      geoPollScreenBackground,
      showFirstCorrectAnswerer,
      firstCorrectWinnersCount,
      showEventTitleOnPlayer,
      playerAutoJoinRandomNickname,
      playerBanners,
      speakerTileText,
      speakerTileBackgroundColor,
      speakerTileTextColor,
      speakerTileVisible,
      speakerQuestionsEnabled,
      programTileText,
      programTileBackgroundColor,
      programTileTextColor,
      programTileLinkUrl,
      programTileVisible,
      photoWallTileVisible,
      videoWallTileVisible,
      playerQuizResultsTileVisible,
      playerQuizResultsTileText,
      playerQuizResultsTileBackgroundColor,
      playerQuizResultsTileTextColor,
      playerQuizResultsSubQuizId,
      playerTilesOrder,
      playerTilesGridColumns,
      reactionsOverlayText,
      reactionsWidgets,
      playerVisibleResultQuestionIds,
      playerVisibleDebateSeriesIds,
      debateSeriesShowRounds,
      playerVoteOptionTextColor,
      playerVoteProgressTrackColor,
      playerVoteProgressBarColor,
      networkingProfileBackgroundColor,
      networkingProfileTextColor,
      networkingProjectorIconColor,
      networkingNavIconColor,
      randomizerMode,
      randomizerListMode,
      randomizerTitle,
      randomizerNamesText,
      randomizerMinNumber,
      randomizerMaxNumber,
      randomizerWinnersCount,
      randomizerExcludeWinners,
      randomizerSelectedWinners,
      randomizerCurrentWinners,
      randomizerAnimationPool,
      randomizerHistory,
      randomizerRunId,
      photoWallBaseUrl,
      photoWallImageCount,
      photoWallImageExt,
      photoWallGridColumns,
      photoWallAnimate,
      photoWallKenBurns,
      videoWallHorizontalItems,
      videoWallHorizontalPosterUrl,
      videoWallVerticalItems,
      videoWallVerticalPosterUrl,
      videoWallTileCoverUrl,
      videoWallProjectorShowHorizontal,
      videoWallProjectorShowVertical,
      videoWallProjectorMaxVideos,
      videoWallProjectorActiveSeconds,
      videoWallProjectorFreezeSeconds,
      reportTitle,
      reportModules,
      reportVoteQuestionIds,
      reportQuizQuestionIds,
      reportQuizSubQuizIds,
      reportSubQuizHideParticipantTableIds,
      reportRandomizerRunIds,
      reportReactionsWidgetIds,
      reportSpeakerQuestionIds,
      reportFeedbackFormIds,
      reportPublished,
      brandPrimaryColor,
      brandAccentColor,
      brandSurfaceColor,
      brandTextColor,
      brandInputTextColor,
      brandFontFamily,
      brandFontUrl,
      projectorQuestionFontFamily,
      projectorQuestionFontUrl,
      projectorQuestionFontUrls,
      brandLogoUrl,
      brandPlayerBackgroundImageUrl,
      brandPlayerBackgroundAnchor,
      brandProjectorBackgroundImageUrl,
      brandProjectorBackgroundAnchor,
      brandBodyBackgroundColor,
      brandTheme,
      appliedEventThemeName,
      appliedEventThemeKey,
      projectorJoinQrVisible,
      projectorBrowserZoom,
      projectorContentMaxWidthPx,
      projectorJoinQrOverlayVisible,
      projectorJoinQrText,
      projectorJoinQrTextColor,
      projectorJoinQrOverlaySizePx,
      projectorJoinQrOverlayInsetVerticalPx,
      projectorJoinQrOverlayInsetHorizontalPx,
      projectorJoinQrOverlayCorner,
    ],
  );

  const emitPublicViewPatch = useCallback(
    (patch: PublicViewSetPatch = {}) => {
      if (!quizId) return;
      emitAdminPublicViewPatch({ quizId, ...patch });
    },
    [quizId],
  );

  const emitBrandingPatch = useCallback(
    (patch: PublicViewSetPatch) => {
      // Только явные поля — иначе projector-dedupe схлопывает быстрые toggle’ы QR/цветов.
      emitPublicViewPatch(patch);
    },
    [emitPublicViewPatch],
  );

  return { emitPublicViewSet, emitPublicViewPatch, emitBrandingPatch };
}
