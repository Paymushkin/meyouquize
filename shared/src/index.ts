import {
  clampPhotoWallGridColumns,
  clampPhotoWallImageCount,
  sanitizePhotoWallBaseUrl,
  sanitizePhotoWallImageExt,
  type PhotoWallImageExt,
} from "./photoWall.js";
import {
  clampVideoWallProjectorActiveSeconds,
  clampVideoWallProjectorFreezeSeconds,
  clampVideoWallProjectorMaxVideos,
  sanitizeVideoWallItems,
  sanitizeVideoWallPosterUrl,
  type VideoWallItem,
} from "./videoWall.js";
import type { BrandThemeId } from "./brandThemes.js";
import type { EventThemeBranding } from "./eventThemeBranding.js";
import type { GeoPollRegionHeatScale } from "./geoPollRegionHeatScale.js";
import {
  DEFAULT_GEO_POLL_REGION_HEAT_SCALE,
  normalizeGeoPollRegionHeatScale,
} from "./geoPollRegionHeatScale.js";
import type {
  ProjectorNetworkingSpotlightGuest,
  ProjectorNetworkingStats,
  ProjectorTimelineState,
} from "./projectorTimeline.js";
import {
  DEFAULT_PROJECTOR_TIMELINE_STATE,
  normalizeProjectorTimelineState,
  sanitizeProjectorNetworkingSpotlightGuests,
  sanitizeProjectorNetworkingStats,
} from "./projectorTimeline.js";
import {
  eventThemeBrandingToPublicViewPatch,
  sanitizeAppliedEventThemeKey,
  pickEventThemeBrandingFromPublicView,
} from "./eventThemeBranding.js";
import { sanitizeBrandThemeId } from "./brandThemes.js";
import {
  migrateLegacyTagCloudManualIntoMap,
  withProjectorTagCloudFields,
  type TagCloudManualByQuestionId,
  type TagCloudQuestionManualState,
  type OptionVoteCountOverride,
} from "./tagCloudManual.js";
import type {
  NetworkingJoinFormCopy,
  NetworkingJoinFormFields,
  NetworkingJoinFormMode,
  NetworkingPlayerTab,
} from "./networkingJoinForm.js";
import {
  DEFAULT_NETWORKING_JOIN_FORM_COPY,
  DEFAULT_NETWORKING_JOIN_FORM_FIELDS,
  DEFAULT_NETWORKING_PLAYER_TAB,
  normalizeNetworkingJoinFormCopy,
  normalizeNetworkingJoinFormFields,
  normalizeNetworkingJoinFormMode,
  normalizeNetworkingPlayerTab,
} from "./networkingJoinForm.js";
import {
  filterMediaBrandFontUrls,
  isBuiltinBrandFontFamily,
  isMediaBrandFontUrl,
  sanitizeBrandFontUrls,
} from "./brandFontFaces.js";
export type {
  NetworkingJoinFormCopy,
  NetworkingJoinFormFields,
  NetworkingJoinFormMode,
  NetworkingJoinFieldVisibility,
  NetworkingPlayerTab,
  NetworkingProfileTextFields,
} from "./networkingJoinForm.js";
export {
  DEFAULT_NETWORKING_JOIN_FORM_COPY,
  DEFAULT_NETWORKING_JOIN_FORM_FIELDS,
  DEFAULT_NETWORKING_PLAYER_TAB,
  NETWORKING_JOIN_PRIVACY_CONSENT_LINK_LABEL,
  NETWORKING_JOIN_PRIVACY_CONSENT_PREFIX,
  formatNetworkingGuestIdentity,
  getNetworkingJoinFieldVisibility,
  isValidNetworkingEmail,
  isValidNetworkingPhone,
  networkingJoinFieldPlaceholder,
  normalizeNetworkingJoinFormCopy,
  normalizeNetworkingJoinFormFields,
  normalizeNetworkingJoinFormMode,
  normalizeNetworkingPlayerTab,
  usesExtendedNetworkingJoinForm,
  validateNetworkingJoinDraft,
} from "./networkingJoinForm.js";
import { sanitizeVoteOptionBorderColor } from "./voteOptionBorderColor.js";
import { sanitizeVoteFillColor, sanitizeVoteQuestionTextColor } from "./voteQuestionTextStyle.js";
import type { SpeakerQuestionSession } from "./speakerQuestionSessions.js";
import { normalizeSpeakerQuestionSessions } from "./speakerQuestionSessions.js";
export type { SpeakerQuestionSession } from "./speakerQuestionSessions.js";
export {
  DEFAULT_SPEAKER_SESSION_NAME,
  LEGACY_DEFAULT_SPEAKER_SESSION_ID,
  createSpeakerSessionId,
  findSpeakerSessionName,
  groupSpeakerQuestionsBySession,
  normalizeSpeakerQuestionSessions,
} from "./speakerQuestionSessions.js";
export type { SpeakerQuestionSessionGroup } from "./speakerQuestionSessions.js";

export type QuestionType = "single" | "multi" | "tag_cloud" | "ranking" | "temperature" | "fact";
export type QuizStatus = "draft" | "live" | "finished";
export const SPEAKER_TILE_ID = "speaker_tile";
export const PROGRAM_TILE_ID = "program_tile";
export const PHOTO_WALL_TILE_ID = "photo_wall_tile";
export const VIDEO_WALL_TILE_ID = "video_wall_tile";
/** Плитка 1×1 «Мой квиз» с личным отчётом по сабквизу в интерфейсе игрока */
export const QUIZ_RESULTS_TILE_ID = "quiz_results_tile";

/** Id плитки отчёта для конкретного сабквиза: `quiz_results_tile:<subQuizId>`. */
export function quizResultsTileIdForSubQuiz(subQuizId: string): string {
  return `${QUIZ_RESULTS_TILE_ID}:${subQuizId.trim()}`;
}

export function isQuizResultsTileId(tileId: string): boolean {
  return tileId === QUIZ_RESULTS_TILE_ID || tileId.startsWith(`${QUIZ_RESULTS_TILE_ID}:`);
}

/** `null` для устаревшей единственной плитки `quiz_results_tile` без суффикса. */
export function parseQuizResultsSubQuizIdFromTileId(tileId: string): string | null {
  if (tileId === QUIZ_RESULTS_TILE_ID) return null;
  const prefix = `${QUIZ_RESULTS_TILE_ID}:`;
  if (!tileId.startsWith(prefix)) return null;
  const id = tileId.slice(prefix.length).trim();
  return id.length > 0 ? id.slice(0, 80) : null;
}

function sanitizeSubQuizIdList(raw: unknown, maxItems: number): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const id = item.trim().slice(0, 80);
    if (!id || out.includes(id)) continue;
    out.push(id);
    if (out.length >= maxItems) break;
  }
  return out;
}

/** Убирает плитки отчёта из середины списка и ставит их в конец (порядок сохраняется). */
export function withQuizResultsTileLast(tileIds: string[]): string[] {
  const rest = tileIds.filter((id) => !isQuizResultsTileId(id));
  const quizTiles: string[] = [];
  for (const id of tileIds) {
    if (!isQuizResultsTileId(id)) continue;
    if (!quizTiles.includes(id)) quizTiles.push(id);
  }
  return [...rest, ...quizTiles];
}

export interface OptionInput {
  text: string;
  isCorrect: boolean;
  imageUrl?: string;
  /** Для temperature: вес варианта 0–100. */
  weight?: number;
}

export interface QuestionInput {
  text: string;
  type: QuestionType;
  points: number;
  maxAnswers?: number;
  imageUrl?: string;
  options: OptionInput[];
}

export interface CreateQuizPayload {
  title: string;
  questions: QuestionInput[];
}

export interface QuizJoinPayload {
  slug: string;
  nickname: string;
  deviceId: string;
}

export interface SubmitAnswerPayload {
  quizId: string;
  questionId: string;
  optionIds?: string[];
  /** Порядок id вариантов (лучше → хуже) для типа ranking */
  rankedOptionIds?: string[];
  tagAnswers?: string[];
}

export type PublicViewMode =
  | "title"
  | "question"
  | "leaderboard"
  | "speaker_questions"
  | "reactions"
  | "randomizer"
  | "photo_wall"
  | "video_wall"
  | "report"
  | "debate_compare"
  | "debate_series"
  | "networking_profiles"
  | "networking_stats"
  | "networking_incomplete"
  | "join_qr";
export type QuestionRevealStage = "options" | "results";
export type RandomizerMode = "names" | "numbers";
export type RandomizerListMode = "participants_only" | "free_list";
export type ReportModuleId =
  | "event_header"
  | "participation_summary"
  | "quiz_results"
  | "vote_results"
  | "reactions_summary"
  | "feedback_summary"
  | "randomizer_summary"
  | "speaker_questions_summary"
  | "banners_summary";

export type CloudWordCount = { text: string; count: number };

export type {
  TagCloudQuestionManualState,
  TagCloudManualByQuestionId,
  OptionVoteCountOverride,
} from "./tagCloudManual.js";
export {
  EMPTY_TAG_CLOUD_QUESTION_MANUAL,
  hasTagCloudManualContent,
  migrateLegacyTagCloudManualIntoMap,
  resolveTagCloudManualForQuestion,
  withProjectorTagCloudFields,
  resolveOptionDisplayCount,
  hasOptionVoteCountOverride,
  applyOptionVoteCountOverrides,
  applyQuestionResultManualDisplay,
} from "./tagCloudManual.js";
export { buildCloudWordsForDisplay, aggregateTagCloudWordCounts } from "./tagCloudMerge.js";
export type {
  DebateCompareRow,
  DebateOptionStat,
  DebateSeriesOptionStat,
} from "./debateCompare.js";
export {
  buildDebateCompareRows,
  DEFAULT_DEBATE_SERIES_RESULT_TITLE,
  debateOptionPercents,
  formatDebateSwingLabel,
  groupDebateSeriesQuestionIds,
  isDebateUndecidedOption,
  resolveDebateSeriesResultTitle,
  singlePollDebateSideBySideEligible,
  sumDebateSeriesOptionStats,
} from "./debateCompare.js";
export type { GeoPollDictionaryId } from "./geoPollDictionaries.js";
export {
  GEO_POLL_DICTIONARY_CENTRAL_ASIA_COUNTRIES,
  GEO_POLL_DICTIONARY_OPTIONS,
  GEO_POLL_DICTIONARY_WORLD_CITIES,
  GEO_POLL_DICTIONARY_WORLD_COUNTRIES,
  geoPollDictionaryInputLabel,
  geoPollDictionaryLabel,
  isGeoPollDictionary,
  normalizeGeoPollDictionaryId,
} from "./geoPollDictionaries.js";
export type { GeoPollMapKind, GeoPollMapPoint } from "./geoPollMapLayout.js";
export {
  buildGeoPollMapMarkers,
  geoPollMapKind,
  geoPollMapViewBox,
  projectGeoLatLon,
} from "./geoPollMapLayout.js";
export type { GeoPollRegionHeatScale } from "./geoPollRegionHeatScale.js";
export {
  DEFAULT_GEO_POLL_REGION_HEAT_SCALE,
  GEO_POLL_REGION_HEAT_SCALE_OPTIONS,
  geoPollRegionHeatIntensity,
  geoPollRegionHeatLegendCssGradient,
  geoPollRegionHeatScaleLabel,
  isGeoPollRegionHeatScale,
  normalizeGeoPollRegionHeatScale,
  resolveGeoPollRegionHeatFillColor,
  resolveGeoPollRegionHeatFillOpacity,
} from "./geoPollRegionHeatScale.js";
export type {
  ProjectorNetworkingSpotlightGuest,
  ProjectorNetworkingStats,
  ProjectorTimelineMode,
  ProjectorTimelineState,
  ProjectorTimelineStep,
} from "./projectorTimeline.js";
export {
  DEFAULT_JOIN_QR_TIMELINE_STEP,
  DEFAULT_PROJECTOR_TIMELINE_STATE,
  PROJECTOR_NETWORKING_PROFILE_SLOT_SEC,
  PROJECTOR_PLAYLIST_MODES,
  isProjectorTimelineAdvancing,
  networkingProfileSlotsForDuration,
  normalizeProjectorTimelineState,
  projectorTimelineStepToPublicViewPatch,
  sanitizeProjectorNetworkingSpotlightGuests,
  sanitizeProjectorNetworkingStats,
} from "./projectorTimeline.js";
export {
  DEBATE_POLL_DEFAULT_QUESTION_TEXT,
  GEO_POLL_DEFAULT_QUESTION_TEXT,
  buildDebatePollQuestionPatch,
  buildDebateSeriesNextRoundPatch,
  buildGeoPollQuestionPatch,
  debatePollOptions,
  isDebatePollPreset,
  isGeoPollPreset,
  withDebateOptionColors,
} from "./interactivePresets.js";
export { resolveMultiMaxAnswers } from "./multiMaxAnswers.js";
export {
  DEBATE_DEFAULT_OPTION_COLORS,
  contrastingTextOnColor,
  debateDefaultOptionColor,
  sanitizeOptionColor,
} from "./optionColor.js";
export type {
  PhotoWallImageExt,
  PhotoWallAlbumPhoto,
  PhotoWallCollageLayout,
  PhotoWallCollageGridCell,
} from "./photoWall.js";
export {
  PHOTO_WALL_MAX_IMAGE_COUNT,
  PHOTO_WALL_DEFAULT_IMAGE_EXT,
  PHOTO_WALL_PHOTO_WIDTH,
  PHOTO_WALL_PHOTO_HEIGHT,
  PHOTO_WALL_WATERFALL_MIN_TILES_PER_COLUMN,
  PHOTO_WALL_SCROLL_SPEED_PX_PER_SEC,
  PHOTO_WALL_COLLAGE_PHOTO_COUNT,
  PHOTO_WALL_COLLAGE_GAP_PX,
  PHOTO_WALL_INSERT_INTERVAL_MS,
  PHOTO_WALL_INSERT_RETRY_MS,
  PHOTO_WALL_INSERT_DURATION_MS,
  buildPhotoWallAlbumPhotos,
  buildPhotoWallImageUrl,
  buildPhotoWallWaterfallColumnPhotos,
  clampPhotoWallGridColumns,
  clampPhotoWallImageCount,
  photoWallCollagePhotoIndices,
  resolvePhotoWallCollageLayout,
  photoWallKenBurnsVariant,
  photoWallColumnPhotoIndices,
  photoWallPickInsertPhotoIndex,
  photoWallPickRemovalTileIndex,
  photoWallSlotPhotoIndex,
  photoWallTileAspectRatio,
  photoWallWaterfallScrollDurationSec,
  photoWallWaterfallScrollSpeedPxPerSec,
  resolvePhotoWallColumnCount,
  sanitizePhotoWallBaseUrl,
  sanitizePhotoWallImageExt,
} from "./photoWall.js";
export type {
  VideoWallAlbumVideo,
  VideoWallCollageLayout,
  VideoWallItem,
  VideoWallOrientation,
} from "./videoWall.js";
export {
  VIDEO_WALL_MAX_ITEM_COUNT,
  VIDEO_WALL_PROJECTOR_MAX_VIDEOS,
  VIDEO_WALL_PROJECTOR_DEFAULT_MAX_VIDEOS,
  VIDEO_WALL_PROJECTOR_DEFAULT_ACTIVE_SECONDS,
  VIDEO_WALL_PROJECTOR_MAX_ACTIVE_SECONDS,
  VIDEO_WALL_PROJECTOR_DEFAULT_FREEZE_SECONDS,
  VIDEO_WALL_PROJECTOR_MAX_FREEZE_SECONDS,
  VIDEO_WALL_COLLAGE_VIDEO_COUNT,
  VIDEO_WALL_COLLAGE_GAP_PX,
  buildVideoWallAlbumVideos,
  clampVideoWallProjectorActiveSeconds,
  clampVideoWallProjectorFreezeSeconds,
  clampVideoWallProjectorMaxVideos,
  pickVideoWallProjectorVideos,
  resolveVideoWallCollageLayout,
  resolveVideoWallTileCoverUrl,
  sanitizeVideoWallItemTitle,
  sanitizeVideoWallItemUrl,
  sanitizeVideoWallItems,
  sanitizeVideoWallPosterUrl,
  videoWallCollageVideoIndices,
  videoWallMimeTypeForUrl,
  withVideoWallPlaybackContentType,
} from "./videoWall.js";
export type PublicBannerVisualStyle = "image" | "tile";

export type PublicBanner = {
  id: string;
  linkUrl: string;
  /** Для visualStyle=image; для tile может быть пустым. */
  backgroundUrl: string;
  size: "2x1" | "1x1" | "full";
  isVisible: boolean;
  /** image (по умолчанию) — картинка; tile — как плитка спикеров (цвет + текст). */
  visualStyle?: PublicBannerVisualStyle;
  /** Текст для visualStyle=tile */
  text?: string;
  /** Фон для visualStyle=tile */
  backgroundColor?: string;
  /** Цвет текста для visualStyle=tile */
  textColor?: string;
};
export type PublicReactionWidget = {
  id: string;
  title: string;
  reactions: string[];
};
export type PublicReactionWidgetStats = {
  widgetId: string;
  counts: Record<string, number>;
};
export type PublicBannerClickStats = {
  bannerId: string;
  uniqueClicks: number;
};
export type RandomizerHistoryEntry = {
  timestamp: string;
  winners: string[];
  mode: RandomizerMode;
};

/** Вертикальный якорь фоновой картинки при background-size: cover. */
export type BrandBackgroundAnchor = "top" | "center" | "bottom";
export const BRAND_BACKGROUND_ANCHORS = ["top", "center", "bottom"] as const;
/** Исторически фон игрока прижимался вниз. */
export const DEFAULT_BRAND_PLAYER_BACKGROUND_ANCHOR: BrandBackgroundAnchor = "bottom";
export const DEFAULT_BRAND_PROJECTOR_BACKGROUND_ANCHOR: BrandBackgroundAnchor = "center";

export function sanitizeBrandBackgroundAnchor(
  value: unknown,
  fallback: BrandBackgroundAnchor,
): BrandBackgroundAnchor {
  return value === "top" || value === "center" || value === "bottom" ? value : fallback;
}

export interface PublicViewState {
  mode: PublicViewMode;
  questionId?: string;
  /** Финальный вопрос дебатов для режима `debate_compare`. */
  debateCompareQuestionId?: string;
  /** Серия дебатов для накопительного итога (`debate_series`). */
  debateSeriesId?: string;
  /** В режиме серии: cumulative (по умолчанию) или текущий раунд. */
  debateSeriesView?: "cumulative" | "round";
  /** Явный набор раундов для накопительного итога (прошедшие). Пусто = все раунды серии. */
  debateSeriesQuestionIds?: string[];
  /** Под накопительным итогом серии показывать шкалы по каждому раунду (мельче). */
  debateSeriesShowRounds: boolean;
  questionRevealStage: QuestionRevealStage;
  highlightedLeadersCount: number;
  /** Сабквиз для режима `leaderboard` на проекторе (пусто = первый по sortOrder). */
  leaderboardSubQuizId: string;
  showVoteCount: boolean;
  /** Геоопрос на проекторе: показывать боковой список ответов */
  geoPollShowAnswerList: boolean;
  /** Геоопрос: заливка региона непрозрачнее при большем числе голосов (по умолчанию выкл.) */
  geoPollRegionHeatEnabled: boolean;
  /**
   * Шкала интенсивности заливки регионов (брендирование).
   * `region` — цвет «Подсветка региона» + прозрачность; остальные — цветовые пресеты.
   */
  geoPollRegionHeatScale: GeoPollRegionHeatScale;
  /**
   * Серверный плейлист проектора (эксперимент).
   * Хранится в publicView JSON; откат — удалить ключ / задеплоить код без поля.
   */
  projectorTimeline: ProjectorTimelineState;
  /** Опциональный модуль нетворкинга гостей внутри квиза (эксперимент). */
  networkingEnabled: boolean;
  /**
   * Форма входа при включённом нетворкинге:
   * - interactive — ник + случайное (по умолчанию);
   * - networking — ФИО + опционально компания / полезен / ищу;
   * - pharma — ФИО + должность + номер аптеки (необяз.).
   * Legacy: simple→interactive, full→networking.
   */
  networkingJoinFormMode: NetworkingJoinFormMode;
  /** Какие поля показывать в режиме networking (ФИО всегда). */
  networkingJoinFormFields: NetworkingJoinFormFields;
  /** Названия и плейсхолдеры «полезен» / «ищу». */
  networkingJoinFormCopy: NetworkingJoinFormCopy;
  /** Стартовая вкладка нетворкинга у игрока (если нет сохранённого выбора). */
  networkingDefaultTab: NetworkingPlayerTab;
  /** Фон карточки профиля (список гостей + проектор). */
  networkingProfileBackgroundColor: string;
  /** Текст на карточке профиля (список гостей + проектор). */
  networkingProfileTextColor: string;
  /** Цвет иконок статистики нетворкинга на проекторе. */
  networkingProjectorIconColor: string;
  /** Цвет иконок нижней навигации нетворкинга у игрока. */
  networkingNavIconColor: string;
  /** Гости для ротации на шагах networking_profiles / networking_incomplete. */
  networkingSpotlightGuests: ProjectorNetworkingSpotlightGuest[];
  /** Счётчики для режима networking_stats. */
  networkingStats: ProjectorNetworkingStats;
  /** Показывать подсветку правильного ответа в вариантах на проекторе */
  showCorrectOption: boolean;
  showQuestionTitle: boolean;
  hiddenTagTexts: string[];
  injectedTagWords: CloudWordCount[];
  tagCountOverrides: CloudWordCount[];
  /** Ручные теги облака по questionId (сохраняются на сервере между перезапусками). */
  tagCloudManualByQuestionId: TagCloudManualByQuestionId;
  projectorBackground: string;
  cloudQuestionColor: string;
  cloudTagColors: string[];
  cloudTopTagColor: string;
  /** Подсветка эталонных («правильных») тегов в облаке на проекторе */
  cloudCorrectTagColor: string;
  cloudDensity: number;
  cloudTagPadding: number;
  cloudSpiral: "archimedean" | "rectangular";
  cloudAnimationStrength: number;
  /** Обычное голосование: стиль столбиков */
  voteQuestionTextColor: string;
  voteOptionTextColor: string;
  /** Бордер плиток вариантов на проекторе (этап «варианты»): #hex или rgba(...). */
  voteOptionBorderColor: string;
  voteProgressTrackColor: string;
  voteProgressBarColor: string;
  /** Геоопрос на проекторе: цвет точки на карте */
  geoPollMarkerColor: string;
  /** Геоопрос: заливка региона без голоса */
  geoPollRegionFillIdle: string;
  /** Геоопрос: заливка региона с голосом */
  geoPollRegionFillVoted: string;
  /** Геоопрос: обводка региона idle */
  geoPollRegionStrokeIdle: string;
  /** Геоопрос: обводка региона voted */
  geoPollRegionStrokeVoted: string;
  /** Фон экрана геоопроса: `transparent` или #RRGGBB */
  geoPollScreenBackground: string;
  /** Для голосований комнаты: показывать на проекторе ники первых верно ответивших */
  showFirstCorrectAnswerer: boolean;
  /** Сколько первых верных ответов показать (1–20), если showFirstCorrectAnswerer */
  firstCorrectWinnersCount: number;
  /** Секция «Вопросы спикерам»: показывать кнопку у игроков */
  speakerQuestionsEnabled: boolean;
  /** Сессии вопросов спикерам (спикеры внутри каждой сессии). */
  speakerQuestionSessions: SpeakerQuestionSession[];
  /** Активная сессия: её спикеры доступны игроку при создании вопроса. */
  activeSpeakerSessionId: string | null;
  /**
   * Секция «Вопросы спикерам»: список спикеров активной сессии
   * (derived; для обратной совместимости player/projector).
   */
  speakerQuestionsSpeakers: string[];
  /** Секция «Вопросы спикерам»: список доступных реакций */
  speakerQuestionsReactions: string[];
  /** Секция «Вопросы спикерам»: показывать автора вопроса в режиме проектора */
  speakerQuestionsShowAuthorOnScreen: boolean;
  /** Секция «Вопросы спикерам»: показывать подпись «кому: …» на проекторе */
  speakerQuestionsShowRecipientOnScreen: boolean;
  /** Секция «Вопросы спикерам»: показывать счётчики реакций на проекторе */
  speakerQuestionsShowReactionsOnScreen: boolean;
  /** Разрешить в форме игрока вариант «Всем спикерам» */
  speakerQuestionsAllowAllSpeakersTarget: boolean;
  /**
   * Страница модератора `/s/:slug`: показывать все вопросы (true)
   * или только со статусом APPROVED (false, по умолчанию).
   */
  speakerQuestionsModeratorShowAll: boolean;
  /** Показывать название ивента в интерфейсе игрока */
  showEventTitleOnPlayer: boolean;
  /** Вход в ивент без формы: сразу случайный ник (пользователь может сменить позже). */
  playerAutoJoinRandomNickname: boolean;
  /** Баннеры для пользовательского интерфейса */
  playerBanners: PublicBanner[];
  /** Уникальные клики по баннерам (для админки). */
  playerBannerClickStats: PublicBannerClickStats[];
  /** Участники, уже кликнувшие по баннеру (для дедупликации, только сервер/админка). */
  playerBannerClickParticipantIds: Record<string, string[]>;
  /** id активного баннера, который показывается пользователям */
  activePlayerBannerId?: string;
  /** Текст плитки "Вопросы спикерам" у пользователя */
  speakerTileText: string;
  /** Фоновый цвет плитки "Вопросы спикерам" у пользователя */
  speakerTileBackgroundColor: string;
  /** Цвет текста плитки "Вопросы спикерам" у пользователя */
  speakerTileTextColor: string;
  /** Показывать плитку "Вопросы спикерам" у пользователя */
  speakerTileVisible: boolean;
  /** Текст кнопки "Программа" у пользователя */
  programTileText: string;
  /** Фоновый цвет кнопки "Программа" у пользователя */
  programTileBackgroundColor: string;
  /** Цвет текста кнопки "Программа" у пользователя */
  programTileTextColor: string;
  /** Внешняя ссылка кнопки "Программа" у пользователя */
  programTileLinkUrl: string;
  /** Показывать кнопку "Программа" у пользователя */
  programTileVisible: boolean;
  /** Показывать плитку фотостены (коллаж) у пользователя */
  photoWallTileVisible: boolean;
  /** Показывать плитку видеосцены у пользователя */
  videoWallTileVisible: boolean;
  /** Обложка плитки 1×1 видеосцены у участников */
  videoWallTileCoverUrl: string;
  /** Плитка 1×1 с личным отчётом по квизу (сабквиз) */
  playerQuizResultsTileVisible: boolean;
  playerQuizResultsTileText: string;
  playerQuizResultsTileBackgroundColor: string;
  playerQuizResultsTileTextColor: string;
  /** Пусто = первый сабквиз по sortOrder; иначе id сабквиза для отчёта (legacy) */
  playerQuizResultsSubQuizId: string;
  /** Сабквизы, для которых у игрока показана плитка личного отчёта */
  playerQuizResultsSubQuizIds: string[];
  /** Порядок плиток в пользовательском интерфейсе (баннеры + speaker_tile + program_tile) */
  playerTilesOrder: string[];
  /** Число колонок сетки плиток у игрока (2 или 3). */
  playerTilesGridColumns: 2 | 3;
  /** Крупный текст в режиме реакций на проекторе (по центру экрана) */
  reactionsOverlayText: string;
  /** Набор сохраненных виджетов реакций для админки */
  reactionsWidgets: PublicReactionWidget[];
  /** Сохраненные счетчики реакций по виджетам (персистентно) */
  reactionsWidgetStats: PublicReactionWidgetStats[];
  /** Список questionId, для которых у пользователя показываются плитки результатов */
  playerVisibleResultQuestionIds: string[];
  /** Список debateSeriesId, для которых у пользователя показывается накопительный итог серии */
  playerVisibleDebateSeriesIds: string[];
  /** Интерфейс пользователя: цвет текста ответов в карточках результатов */
  playerVoteOptionTextColor: string;
  /** Интерфейс пользователя: цвет трека прогресс-бара в карточках результатов */
  playerVoteProgressTrackColor: string;
  /** Интерфейс пользователя: цвет заполнения прогресс-бара в карточках результатов */
  playerVoteProgressBarColor: string;
  /** Проектор: крупный QR на экране ивента (title) */
  projectorJoinQrVisible: boolean;
  /** Проектор: масштаб браузера (CSS zoom), коэффициент 0.5–5.0 */
  projectorBrowserZoom: number;
  /** Проектор: макс. ширина контейнера контента (px) */
  projectorContentMaxWidthPx: number;
  /** Проектор: компактный QR в углу на голосованиях и других экранах */
  projectorJoinQrOverlayVisible: boolean;
  /** Проектор: подпись рядом с QR-кодом входа */
  projectorJoinQrText: string;
  projectorJoinQrTextColor: string;
  /** Проектор: размер компактного QR на экранах контента (px) */
  projectorJoinQrOverlaySizePx: number;
  /** Проектор: отступ компактного QR от верхнего/нижнего края (px) */
  projectorJoinQrOverlayInsetVerticalPx: number;
  /** Проектор: отступ компактного QR от левого/правого края (px) */
  projectorJoinQrOverlayInsetHorizontalPx: number;
  /** @deprecated используйте vertical/horizontal; оставлено для миграции */
  projectorJoinQrOverlayInsetPx: number;
  /** Проектор: угол размещения компактного QR */
  projectorJoinQrOverlayCorner: ProjectorJoinQrOverlayCorner;
  /** Рандомайзер: режим выбора (имена/числа) */
  randomizerMode: RandomizerMode;
  /** Рандомайзер: источник списка имён */
  randomizerListMode: RandomizerListMode;
  /** Рандомайзер: заголовок блока на проекторе */
  randomizerTitle: string;
  /** Рандомайзер: исходный список имён (по одному в строке) */
  randomizerNamesText: string;
  /** Рандомайзер: нижняя граница диапазона чисел */
  randomizerMinNumber: number;
  /** Рандомайзер: верхняя граница диапазона чисел */
  randomizerMaxNumber: number;
  /** Рандомайзер: сколько победителей выбирать за запуск */
  randomizerWinnersCount: number;
  /** Рандомайзер: исключать ранее выбранных */
  randomizerExcludeWinners: boolean;
  /** Рандомайзер: список ранее выбранных победителей (для исключения) */
  randomizerSelectedWinners: string[];
  /** Рандомайзер: победители последнего запуска */
  randomizerCurrentWinners: string[];
  /**
   * Рандомайзер: snapshot пула для анимации перебора на проекторе
   * (нужен в режиме «только участники», когда randomizerNamesText пуст).
   */
  randomizerAnimationPool: string[];
  /** Рандомайзер: история запусков */
  randomizerHistory: RandomizerHistoryEntry[];
  /** Рандомайзер: счётчик запусков (триггер анимации на проекторе) */
  randomizerRunId: number;
  /** Фотостена: HTTPS-префикс папки в object storage (с / в конце) */
  photoWallBaseUrl: string;
  /** Фотостена: число файлов 1..N в папке */
  photoWallImageCount: number;
  photoWallImageExt: PhotoWallImageExt;
  /** 0 = auto-fill по ширине экрана */
  photoWallGridColumns: number;
  photoWallAnimate: boolean;
  photoWallKenBurns: boolean;
  /** Видеостена: горизонтальные ролики (полный HTTPS URL + название) */
  videoWallHorizontalItems: VideoWallItem[];
  /** Видеостена: общий постер для горизонтальных */
  videoWallHorizontalPosterUrl: string;
  /** Видеостена: вертикальные ролики (полный HTTPS URL + название) */
  videoWallVerticalItems: VideoWallItem[];
  /** Видеостена: общий постер для вертикальных */
  videoWallVerticalPosterUrl: string;
  /** Проектор: показывать горизонтальные ролики */
  videoWallProjectorShowHorizontal: boolean;
  /** Проектор: показывать вертикальные ролики */
  videoWallProjectorShowVertical: boolean;
  /** Проектор: сколько роликов участвует в сцене */
  videoWallProjectorMaxVideos: number;
  /** Проектор: сколько секунд активно центральное видео */
  videoWallProjectorActiveSeconds: number;
  /** Проектор: секунда стоп-кадра в полосе и старт центрального ролика */
  videoWallProjectorFreezeSeconds: number;
  /** Отчет: заголовок публичной страницы */
  reportTitle: string;
  /** Отчет: включенные блоки и их порядок */
  reportModules: ReportModuleId[];
  /** Отчет: какие голосования показывать (пусто = все) */
  reportVoteQuestionIds: string[];
  /** Отчет: какие вопросы квизов показывать (пусто = все) */
  reportQuizQuestionIds: string[];
  /** Отчет: какие квизы показывать (пусто = все) */
  reportQuizSubQuizIds: string[];
  /**
   * Отчет: id субквизов, для которых скрыта таблица баллов участников по вопросам
   * (как на странице результатов в админке). Пусто = таблица показывается для всех включённых квизов.
   */
  reportSubQuizHideParticipantTableIds: string[];
  /**
   * Отчет: какие запуски рандомайзера показывать (`history:0`, `history:1`, … и/или `current`).
   * Пусто = все запуски из истории и текущие победители (как раньше).
   */
  reportRandomizerRunIds: string[];
  /** Отчет: какие виджеты реакций показывать (id). Пусто = все. */
  reportReactionsWidgetIds: string[];
  /** Отчет: какие вопросы спикерам показывать (id). Пусто = все (в пределах лимита на сервере). */
  reportSpeakerQuestionIds: string[];
  /** Отчет: какие формы обратной связи показывать (id). Пусто = все с ответами. */
  reportFeedbackFormIds: string[];
  /** Отчет: опубликован ли отчет по публичной ссылке */
  reportPublished: boolean;
  /** Бренд: базовый акцентный цвет интерфейса */
  brandPrimaryColor: string;
  /** Бренд: дополнительный цвет интерфейса */
  brandAccentColor: string;
  /** Бренд: цвет поверхностей/карточек */
  brandSurfaceColor: string;
  /** Бренд: базовый цвет текста */
  brandTextColor: string;
  /** Бренд: цвет текста и обводки инпутов в формах игрока */
  brandInputTextColor: string;
  /** Бренд: семейство шрифта */
  brandFontFamily: string;
  /** Бренд: URL файла кастомного шрифта (если используется) */
  brandFontUrl: string;
  /** Бренд: все URL начертаний выбранного семейства (снимок). */
  brandFontUrls?: string[];
  /**
   * Шрифт заголовка вопроса на проекторе.
   * Пустая строка = как brandFontFamily.
   */
  projectorQuestionFontFamily: string;
  projectorQuestionFontUrl: string;
  projectorQuestionFontUrls?: string[];
  /** Бренд: URL логотипа */
  brandLogoUrl: string;
  /** Бренд: URL фона интерфейса игрока */
  brandPlayerBackgroundImageUrl: string;
  /** Бренд: вертикальный якорь фона игрока (cover). */
  brandPlayerBackgroundAnchor: BrandBackgroundAnchor;
  /** Бренд: URL фона проектора */
  brandProjectorBackgroundImageUrl: string;
  /** Бренд: вертикальный якорь фона проектора (cover). */
  brandProjectorBackgroundAnchor: BrandBackgroundAnchor;
  /** Бренд: цвет фона body (внешняя область страницы игрока) */
  brandBodyBackgroundColor: string;
  /** Пресет оформления: стандартный или MeYOU (как demo, только визуал). */
  brandTheme?: BrandThemeId;
  /** Метка последней применённой темы (только для UI, без синхронизации). */
  appliedEventThemeName?: string;
  /** Ключ выбора темы в админке: default | meyou | custom:{id}. */
  appliedEventThemeKey?: string;
  /** @deprecated legacy поле, используйте раздельные player/projector */
  brandBackgroundImageUrl?: string;
}

export interface PublicViewPayload extends PublicViewState {
  title?: string;
}

export type PublicViewPatch = Partial<PublicViewState> & {
  mode?: PublicViewMode;
  questionId?: string;
};

export const DEFAULT_PROJECTOR_JOIN_QR_VISIBLE = false;
export const DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_VISIBLE = false;
export const PROJECTOR_JOIN_QR_TEXT_MAX_LENGTH = 200;
export const DEFAULT_PROJECTOR_JOIN_QR_TEXT = "Сканируйте QR-код, чтобы войти в ивент";
export const DEFAULT_PROJECTOR_JOIN_QR_TEXT_COLOR = "#ffffff";

export const PROJECTOR_BROWSER_ZOOM_MIN = 0.5;
export const PROJECTOR_BROWSER_ZOOM_MAX = 5;
export const PROJECTOR_BROWSER_ZOOM_STEP = 0.1;
export const DEFAULT_PROJECTOR_BROWSER_ZOOM = 1;

/** Макс. ширина контента проектора (px). */
export const PROJECTOR_CONTENT_MAX_WIDTH_PX_MIN = 800;
export const PROJECTOR_CONTENT_MAX_WIDTH_PX_MAX = 7680;
export const DEFAULT_PROJECTOR_CONTENT_MAX_WIDTH_PX = 1920;

export function clampProjectorContentMaxWidthPx(
  value: unknown,
  fallback: number = DEFAULT_PROJECTOR_CONTENT_MAX_WIDTH_PX,
): number {
  const n =
    typeof value === "number" && Number.isFinite(value)
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(
    PROJECTOR_CONTENT_MAX_WIDTH_PX_MAX,
    Math.max(PROJECTOR_CONTENT_MAX_WIDTH_PX_MIN, Math.round(n)),
  );
}

/** Старый формат (проценты 75–150) → коэффициент. */
function coerceProjectorBrowserZoomInput(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

export function clampProjectorBrowserZoom(
  value: unknown,
  fallback: number = DEFAULT_PROJECTOR_BROWSER_ZOOM,
): number {
  let n = coerceProjectorBrowserZoomInput(value);
  if (n == null) return fallback;
  // Миграция: ранее хранили проценты (75–150).
  if (n >= 10) n = n / 100;
  const stepped = Math.round(n / PROJECTOR_BROWSER_ZOOM_STEP) * PROJECTOR_BROWSER_ZOOM_STEP;
  const clamped = Math.min(
    PROJECTOR_BROWSER_ZOOM_MAX,
    Math.max(PROJECTOR_BROWSER_ZOOM_MIN, stepped),
  );
  return Math.round(clamped * 10) / 10;
}

export type ProjectorJoinQrOverlayCorner =
  | "top_right"
  | "top_left"
  | "bottom_right"
  | "bottom_left";

export const DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_SIZE_PX = 150;
export const DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_INSET_VERTICAL_PX = 30;
export const DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_INSET_HORIZONTAL_PX = 30;
/** @deprecated */
export const DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_INSET_PX = 30;
export const DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_CORNER: ProjectorJoinQrOverlayCorner = "top_right";

export const PROJECTOR_JOIN_QR_OVERLAY_CORNERS: ProjectorJoinQrOverlayCorner[] = [
  "top_right",
  "top_left",
  "bottom_right",
  "bottom_left",
];

function sanitizeProjectorJoinQrOverlayCorner(
  value: unknown,
  fallback: ProjectorJoinQrOverlayCorner,
): ProjectorJoinQrOverlayCorner {
  if (
    value === "top_right" ||
    value === "top_left" ||
    value === "bottom_right" ||
    value === "bottom_left"
  ) {
    return value;
  }
  return fallback;
}

export const DEFAULT_PUBLIC_VIEW_STATE: PublicViewState = {
  mode: "join_qr",
  debateSeriesShowRounds: false,
  questionRevealStage: "options",
  highlightedLeadersCount: 3,
  leaderboardSubQuizId: "",
  showVoteCount: false,
  geoPollShowAnswerList: true,
  geoPollRegionHeatEnabled: false,
  geoPollRegionHeatScale: DEFAULT_GEO_POLL_REGION_HEAT_SCALE,
  projectorTimeline: {
    ...DEFAULT_PROJECTOR_TIMELINE_STATE,
    steps: DEFAULT_PROJECTOR_TIMELINE_STATE.steps.map((s) => ({ ...s })),
  },
  networkingEnabled: false,
  networkingJoinFormMode: "interactive",
  networkingJoinFormFields: { ...DEFAULT_NETWORKING_JOIN_FORM_FIELDS },
  networkingJoinFormCopy: { ...DEFAULT_NETWORKING_JOIN_FORM_COPY },
  networkingDefaultTab: DEFAULT_NETWORKING_PLAYER_TAB,
  networkingProfileBackgroundColor: "#ffffff",
  networkingProfileTextColor: "#111111",
  /** Пусто = наследовать brandPrimaryColor при normalize. */
  networkingProjectorIconColor: "",
  /** Пусто = наследовать brandAccentColor при normalize. */
  networkingNavIconColor: "",
  networkingSpotlightGuests: [],
  networkingStats: { messages: 0, guests: 0, acquaintances: 0 },
  showCorrectOption: false,
  showQuestionTitle: true,
  hiddenTagTexts: [],
  injectedTagWords: [],
  tagCountOverrides: [],
  tagCloudManualByQuestionId: {},
  projectorBackground: "#7c5acb",
  cloudQuestionColor: "#1f1f1f",
  cloudTagColors: ["#1f1f1f", "#1976d2", "#2e7d32", "#ef6c00", "#6a1b9a"],
  cloudTopTagColor: "#d32f2f",
  cloudCorrectTagColor: "#2e7d32",
  cloudDensity: 60,
  cloudTagPadding: 5,
  cloudSpiral: "archimedean",
  cloudAnimationStrength: 30,
  voteQuestionTextColor: "#1f1f1f",
  voteOptionTextColor: "#1f1f1f",
  voteOptionBorderColor: "rgba(255,255,255,0.4)",
  voteProgressTrackColor: "#e3e3e3",
  voteProgressBarColor: "#1976d2",
  geoPollMarkerColor: "#F0B429",
  geoPollRegionFillIdle: "#323232",
  geoPollRegionFillVoted: "#5d5d5d",
  geoPollRegionStrokeIdle: "#4a4a4a",
  geoPollRegionStrokeVoted: "#ffffff",
  geoPollScreenBackground: "#111111",
  showFirstCorrectAnswerer: false,
  firstCorrectWinnersCount: 1,
  speakerQuestionsEnabled: false,
  speakerQuestionSessions: [],
  activeSpeakerSessionId: null,
  speakerQuestionsSpeakers: [],
  speakerQuestionsReactions: ["👍", "🔥", "👏", "❤️"],
  speakerQuestionsShowAuthorOnScreen: false,
  speakerQuestionsShowRecipientOnScreen: true,
  speakerQuestionsShowReactionsOnScreen: true,
  speakerQuestionsAllowAllSpeakersTarget: true,
  speakerQuestionsModeratorShowAll: false,
  showEventTitleOnPlayer: true,
  playerAutoJoinRandomNickname: false,
  playerBanners: [],
  playerBannerClickStats: [],
  playerBannerClickParticipantIds: {},
  activePlayerBannerId: undefined,
  speakerTileText: "Вопросы спикерам",
  speakerTileBackgroundColor: "#1976d2",
  speakerTileTextColor: "#ffffff",
  speakerTileVisible: false,
  programTileText: "Программа",
  programTileBackgroundColor: "#6a1b9a",
  programTileTextColor: "#ffffff",
  programTileLinkUrl: "",
  programTileVisible: false,
  photoWallTileVisible: false,
  videoWallTileVisible: false,
  videoWallTileCoverUrl: "",
  playerQuizResultsTileVisible: false,
  playerQuizResultsTileText: "Мой квиз",
  playerQuizResultsTileBackgroundColor: "#2e7d32",
  playerQuizResultsTileTextColor: "#ffffff",
  playerQuizResultsSubQuizId: "",
  playerQuizResultsSubQuizIds: [],
  playerTilesOrder: [PROGRAM_TILE_ID, SPEAKER_TILE_ID, PHOTO_WALL_TILE_ID, VIDEO_WALL_TILE_ID],
  playerTilesGridColumns: 3,
  reactionsOverlayText: "Реакции аудитории",
  reactionsWidgets: [],
  reactionsWidgetStats: [],
  playerVisibleResultQuestionIds: [],
  playerVisibleDebateSeriesIds: [],
  playerVoteOptionTextColor: "#ffffff",
  playerVoteProgressTrackColor: "#6a5600",
  playerVoteProgressBarColor: "#F3F722",
  projectorJoinQrVisible: DEFAULT_PROJECTOR_JOIN_QR_VISIBLE,
  projectorBrowserZoom: DEFAULT_PROJECTOR_BROWSER_ZOOM,
  projectorContentMaxWidthPx: DEFAULT_PROJECTOR_CONTENT_MAX_WIDTH_PX,
  projectorJoinQrOverlayVisible: DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_VISIBLE,
  projectorJoinQrText: DEFAULT_PROJECTOR_JOIN_QR_TEXT,
  projectorJoinQrTextColor: DEFAULT_PROJECTOR_JOIN_QR_TEXT_COLOR,
  projectorJoinQrOverlaySizePx: DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_SIZE_PX,
  projectorJoinQrOverlayInsetVerticalPx: DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_INSET_VERTICAL_PX,
  projectorJoinQrOverlayInsetHorizontalPx: DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_INSET_HORIZONTAL_PX,
  projectorJoinQrOverlayInsetPx: DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_INSET_PX,
  projectorJoinQrOverlayCorner: DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_CORNER,
  randomizerMode: "names",
  randomizerListMode: "free_list",
  randomizerTitle: "Рандомайзер",
  randomizerNamesText: "",
  randomizerMinNumber: 1,
  randomizerMaxNumber: 100,
  randomizerWinnersCount: 1,
  randomizerExcludeWinners: true,
  randomizerSelectedWinners: [],
  randomizerCurrentWinners: [],
  randomizerAnimationPool: [],
  randomizerHistory: [],
  randomizerRunId: 0,
  photoWallBaseUrl: "",
  photoWallImageCount: 0,
  photoWallImageExt: "jpg",
  photoWallGridColumns: 0,
  photoWallAnimate: true,
  photoWallKenBurns: true,
  videoWallHorizontalItems: [],
  videoWallHorizontalPosterUrl: "",
  videoWallVerticalItems: [],
  videoWallVerticalPosterUrl: "",
  videoWallProjectorShowHorizontal: true,
  videoWallProjectorShowVertical: true,
  videoWallProjectorMaxVideos: 12,
  videoWallProjectorActiveSeconds: 8,
  videoWallProjectorFreezeSeconds: 10,
  reportTitle: "Отчет мероприятия",
  reportModules: [
    "event_header",
    "participation_summary",
    "quiz_results",
    "vote_results",
    "reactions_summary",
    "feedback_summary",
    "randomizer_summary",
    "speaker_questions_summary",
    "banners_summary",
  ],
  reportVoteQuestionIds: [],
  reportQuizQuestionIds: [],
  reportQuizSubQuizIds: [],
  reportSubQuizHideParticipantTableIds: [],
  reportRandomizerRunIds: [],
  reportReactionsWidgetIds: [],
  reportSpeakerQuestionIds: [],
  reportFeedbackFormIds: [],
  reportPublished: false,
  brandPrimaryColor: "#7c5acb",
  brandAccentColor: "#1976d2",
  brandSurfaceColor: "#ffffff",
  brandTextColor: "#1f1f1f",
  brandInputTextColor: "#ffffff",
  brandFontFamily: "Jost, Arial, sans-serif",
  brandFontUrl: "",
  projectorQuestionFontFamily: "",
  projectorQuestionFontUrl: "",
  brandLogoUrl: "",
  brandPlayerBackgroundImageUrl: "",
  brandPlayerBackgroundAnchor: DEFAULT_BRAND_PLAYER_BACKGROUND_ANCHOR,
  brandProjectorBackgroundImageUrl: "",
  brandProjectorBackgroundAnchor: DEFAULT_BRAND_PROJECTOR_BACKGROUND_ANCHOR,
  brandBodyBackgroundColor: "#000000",
  brandTheme: "default",
};

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.trunc(value)));
}

export { normalizeTagComparable } from "./tagCloudText.js";
import { normalizeTagComparable } from "./tagCloudText.js";

/** Синонимы в одной строке эталона: «синий; голубой» или «синий, голубой». */
export function parseTagCloudReferenceAliases(optionText: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of optionText.split(/[;|,]/u)) {
    const norm = normalizeTagComparable(part);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out;
}

export function tagMatchesReferenceAliases(userComparable: string, optionText: string): boolean {
  if (!userComparable) return false;
  return parseTagCloudReferenceAliases(optionText).includes(userComparable);
}

/** Разбивает ввод участника (одно поле может содержать «а; б, в»). */
export function splitTagCloudUserInput(raw: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of raw.split(/[;|,]/u)) {
    const norm = normalizeTagComparable(part);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out;
}

/** Несколько полей ответа → плоский список нормализованных тегов. */
export function expandTagCloudSubmitLines(lines: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = splitTagCloudUserInput(trimmed);
    const tags = parts.length > 0 ? parts : [normalizeTagComparable(trimmed)].filter(Boolean);
    for (const tag of tags) {
      if (seen.has(tag)) continue;
      seen.add(tag);
      out.push(tag);
    }
  }
  return out;
}

/** JSON из `answer.selectedOptionIds` для облака тегов. */
export function parseStoredTagAnswersJson(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: string[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      for (const tag of splitTagCloudUserInput(item)) {
        if (!tag || seen.has(tag)) continue;
        seen.add(tag);
        out.push(tag);
      }
    }
    return out;
  } catch {
    return [];
  }
}

/** Все нормализованные синонимы эталонных тегов вопроса (только `isCorrect`). */
export function collectTagCloudCorrectAliases(
  options: Array<{ text: string; isCorrect: boolean }>,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const o of options) {
    if (!o.isCorrect) continue;
    for (const alias of parseTagCloudReferenceAliases(o.text)) {
      if (!seen.has(alias)) {
        seen.add(alias);
        out.push(alias);
      }
    }
  }
  return out;
}

/** Все эталонные строки квиза: каждый непустой вариант — отдельный эталон. */
export function collectTagCloudQuizReferenceAliases(
  options: Array<{ text?: string | null }>,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const o of options) {
    const text = typeof o.text === "string" ? o.text.trim() : "";
    if (!text) continue;
    for (const alias of parseTagCloudReferenceAliases(text)) {
      if (!seen.has(alias)) {
        seen.add(alias);
        out.push(alias);
      }
    }
  }
  return out;
}

/** Текст «верного ответа» для отчёта участника. */
export function formatTagCloudReferenceAnswer(
  options: Array<{ text?: string | null; isCorrect: boolean }>,
  mode: "quiz" | "poll",
): string {
  const reference =
    mode === "quiz"
      ? options.filter((o) => typeof o.text === "string" && o.text.trim())
      : options.filter((o) => o.isCorrect && typeof o.text === "string" && o.text.trim());
  if (reference.length === 0) return "—";
  return reference
    .map((o) => {
      const text = typeof o.text === "string" ? o.text : "";
      const aliases = parseTagCloudReferenceAliases(text);
      return aliases.length > 0 ? aliases.join(" / ") : text.trim();
    })
    .join(" · ");
}

/** Подпись баллов с правильным склонением («1 балл», «2 балла», «5 баллов»). */
export function ruBallLabel(n: number): string {
  const v = Math.abs(Math.trunc(n));
  const mod100 = v % 100;
  if (mod100 >= 11 && mod100 <= 14) return `${n} баллов`;
  const mod10 = v % 10;
  if (mod10 === 1) return `${n} балл`;
  if (mod10 >= 2 && mod10 <= 4) return `${n} балла`;
  return `${n} баллов`;
}

function sanitizeCloudWords(
  items: CloudWordCount[] | undefined,
  minCount: number,
): CloudWordCount[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item && typeof item.text === "string" && item.text.trim().length > 0)
    .map((item) => ({
      text: item.text.trim().slice(0, 120),
      count: clampInt(item.count, minCount, 100000),
    }));
}

function sanitizeHiddenTagTexts(items: string[] | undefined): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim().slice(0, 120));
}

function sanitizeOptionVoteCountOverrides(
  items: OptionVoteCountOverride[] | undefined,
): OptionVoteCountOverride[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item && typeof item.text === "string" && item.text.trim().length > 0)
    .map((item) => {
      const mode =
        item.mode === "delta" ? "delta" : item.mode === "absolute" ? "absolute" : undefined;
      const minCount = mode === "delta" ? -100000 : 0;
      return {
        text: item.text.trim().slice(0, 80),
        count: clampInt(item.count, minCount, 100000),
        ...(mode ? { mode } : {}),
      };
    });
}

function sanitizeTagCloudQuestionManualState(value: unknown): TagCloudQuestionManualState | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Partial<TagCloudQuestionManualState>;
  const hiddenTagTexts = sanitizeHiddenTagTexts(row.hiddenTagTexts);
  const injectedTagWords = sanitizeCloudWords(row.injectedTagWords, 1);
  const tagCountOverrides = sanitizeCloudWords(row.tagCountOverrides, 0);
  const optionVoteCountOverrides = sanitizeOptionVoteCountOverrides(row.optionVoteCountOverrides);
  if (
    hiddenTagTexts.length === 0 &&
    injectedTagWords.length === 0 &&
    tagCountOverrides.length === 0 &&
    optionVoteCountOverrides.length === 0
  ) {
    return null;
  }
  return { hiddenTagTexts, injectedTagWords, tagCountOverrides, optionVoteCountOverrides };
}

export function sanitizeTagCloudManualByQuestionId(value: unknown): TagCloudManualByQuestionId {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: TagCloudManualByQuestionId = {};
  for (const [key, raw] of Object.entries(value)) {
    const questionId = key.trim().slice(0, 80);
    if (!questionId) continue;
    const state = sanitizeTagCloudQuestionManualState(raw);
    if (state) out[questionId] = state;
  }
  return out;
}

function sanitizeHex6(value: string | undefined, fallback: string): string {
  if (typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim())) return value.trim();
  return fallback;
}

/** Старый дефолт иконок нетворкинга до наследования от brand. */
const LEGACY_NETWORKING_ICON_COLOR = "#1976d2";

/** Пусто / legacy-дефолт → brand; иначе явный #RRGGBB. */
function sanitizeNetworkingIconColor(value: string | undefined, brandFallback: string): string {
  if (typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    const hex = value.trim();
    if (
      hex.toLowerCase() === LEGACY_NETWORKING_ICON_COLOR &&
      brandFallback.toLowerCase() !== LEGACY_NETWORKING_ICON_COLOR
    ) {
      return brandFallback;
    }
    return hex;
  }
  return brandFallback;
}

/** Фон экрана геоопроса: `transparent` или #RRGGBB. */
function sanitizeGeoPollScreenBackground(value: string | undefined, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (trimmed.toLowerCase() === "transparent") return "transparent";
  const hexFallback = fallback === "transparent" ? "#111111" : fallback;
  return sanitizeHex6(trimmed, hexFallback);
}

function sanitizePalette(colors: string[] | undefined, fallback: string[]): string[] {
  if (!Array.isArray(colors) || colors.length !== 5) return [...fallback];
  return colors.map((color, index) => {
    if (typeof color !== "string" || color.trim().length === 0)
      return fallback[index] ?? fallback[0] ?? "#1f1f1f";
    return color;
  });
}

function sanitizeBrandFontFamily(value: string | undefined, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim().slice(0, 200);
  return trimmed.length > 0 ? trimmed : fallback;
}

/** Пустая строка допустима (наследование brandFontFamily на проекторе). */
function sanitizeOptionalBrandFontFamily(value: string | undefined): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 200);
}

function sanitizeBrandUrl(value: string | undefined): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 1000);
}

const BARE_EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

function extractMailtoAddress(mailtoUrl: string): string {
  try {
    const u = new URL(mailtoUrl);
    if (u.protocol !== "mailto:") return "";
    const raw = (u.pathname || u.href.replace(/^mailto:/i, "")).split("?")[0] ?? "";
    return decodeURIComponent(raw).trim();
  } catch {
    return "";
  }
}

/** Пустая строка, если значение не http(s), mailto: или адрес почты. */
export function sanitizeBannerLinkUrl(value: string | undefined): string {
  if (typeof value !== "string") return "";
  const v = value.trim().slice(0, 1000);
  if (!v) return "";

  try {
    const u = new URL(v);
    if (u.protocol === "http:" || u.protocol === "https:") return v;
    if (u.protocol === "mailto:" && BARE_EMAIL_RE.test(extractMailtoAddress(v))) {
      return v;
    }
  } catch {
    /* ignore */
  }

  if (BARE_EMAIL_RE.test(v)) {
    return `mailto:${v}`;
  }

  return "";
}

export function isValidBannerLinkUrl(value: string): boolean {
  return sanitizeBannerLinkUrl(value).length > 0;
}

/** Пустая строка, если значение не абсолютный http(s) URL (для Zod optionalExternalHttpUrl). */
export function sanitizeExternalHttpUrl(value: string | undefined): string {
  if (typeof value !== "string") return "";
  const v = value.trim().slice(0, 1000);
  if (!v) return "";
  try {
    const u = new URL(v);
    if (u.protocol === "http:" || u.protocol === "https:") return v;
  } catch {
    /* ignore */
  }
  return "";
}

function sanitizeBanners(items: PublicBanner[] | undefined): PublicBanner[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item && typeof item.id === "string")
    .map((item) => {
      const size: PublicBanner["size"] =
        item.size === "1x1" ? "1x1" : item.size === "full" ? "full" : "2x1";
      const visualStyle: PublicBannerVisualStyle = item.visualStyle === "tile" ? "tile" : "image";
      const text = typeof item.text === "string" ? item.text.trim().slice(0, 120) : "";
      const backgroundColor =
        typeof item.backgroundColor === "string" && /^#([0-9a-fA-F]{6})$/.test(item.backgroundColor)
          ? item.backgroundColor
          : "#1976d2";
      const textColor =
        typeof item.textColor === "string" && /^#([0-9a-fA-F]{6})$/.test(item.textColor)
          ? item.textColor
          : "#ffffff";
      const base = {
        id: item.id.trim().slice(0, 80),
        linkUrl: sanitizeBannerLinkUrl(typeof item.linkUrl === "string" ? item.linkUrl : undefined),
        backgroundUrl:
          typeof item.backgroundUrl === "string" ? item.backgroundUrl.trim().slice(0, 1000) : "",
        size: visualStyle === "tile" ? ("full" as const) : size,
        isVisible: typeof item.isVisible === "boolean" ? item.isVisible : false,
      };
      if (visualStyle === "tile") {
        return {
          ...base,
          visualStyle,
          text: text || "Баннер",
          backgroundColor,
          textColor,
        };
      }
      return {
        ...base,
        visualStyle: "image" as const,
      };
    })
    .filter((item) => {
      if (!item.id || !item.linkUrl) return false;
      if (item.visualStyle === "tile") return Boolean(item.text?.trim());
      return item.backgroundUrl.length > 0;
    })
    .slice(0, 50);
}

function sanitizeReactionWidgets(
  items: PublicReactionWidget[] | undefined,
): PublicReactionWidget[] {
  if (!Array.isArray(items)) return [];
  const dedupedIds = new Set<string>();
  const result: PublicReactionWidget[] = [];
  for (const item of items) {
    if (!item || typeof item.id !== "string") continue;
    const id = item.id.trim().slice(0, 80);
    if (!id || dedupedIds.has(id)) continue;
    const title = typeof item.title === "string" ? item.title.trim().slice(0, 120) : "";
    const reactions = Array.isArray(item.reactions)
      ? item.reactions
          .filter((reaction) => typeof reaction === "string")
          .map((reaction) => reaction.trim())
          .filter((reaction) => reaction.length > 0)
          .slice(0, 30)
      : [];
    if (reactions.length === 0) continue;
    dedupedIds.add(id);
    result.push({ id, title, reactions });
    if (result.length >= 100) break;
  }
  return result;
}

function sanitizeBannerClickStats(
  items: PublicBannerClickStats[] | undefined,
): PublicBannerClickStats[] {
  if (!Array.isArray(items)) return [];
  const deduped = new Set<string>();
  const result: PublicBannerClickStats[] = [];
  for (const item of items) {
    if (!item || typeof item.bannerId !== "string") continue;
    const bannerId = item.bannerId.trim().slice(0, 80);
    if (!bannerId || deduped.has(bannerId)) continue;
    const uniqueClicks = Number.isFinite(item.uniqueClicks)
      ? Math.max(0, Math.trunc(item.uniqueClicks))
      : 0;
    deduped.add(bannerId);
    result.push({ bannerId, uniqueClicks });
    if (result.length >= 50) break;
  }
  return result;
}

function sanitizeBannerClickParticipantIds(
  value: Record<string, string[]> | undefined,
): Record<string, string[]> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, string[]> = {};
  for (const [rawBannerId, rawIds] of Object.entries(value)) {
    const bannerId = rawBannerId.trim().slice(0, 80);
    if (!bannerId || !Array.isArray(rawIds)) continue;
    const ids: string[] = [];
    const seen = new Set<string>();
    for (const rawId of rawIds) {
      if (typeof rawId !== "string") continue;
      const participantId = rawId.trim().slice(0, 80);
      if (!participantId || seen.has(participantId)) continue;
      seen.add(participantId);
      ids.push(participantId);
      if (ids.length >= 10_000) break;
    }
    if (ids.length > 0) result[bannerId] = ids;
  }
  return result;
}

function pruneBannerClickData(
  banners: PublicBanner[],
  stats: PublicBannerClickStats[],
  participantIds: Record<string, string[]>,
): {
  playerBannerClickStats: PublicBannerClickStats[];
  playerBannerClickParticipantIds: Record<string, string[]>;
} {
  const bannerIds = new Set(banners.map((banner) => banner.id));
  const prunedParticipants: Record<string, string[]> = {};
  for (const [bannerId, ids] of Object.entries(participantIds)) {
    if (bannerIds.has(bannerId)) prunedParticipants[bannerId] = ids;
  }
  const prunedStats = stats
    .filter((row) => bannerIds.has(row.bannerId))
    .map((row) => ({
      bannerId: row.bannerId,
      uniqueClicks: Math.min(
        row.uniqueClicks,
        prunedParticipants[row.bannerId]?.length ?? row.uniqueClicks,
      ),
    }));
  for (const bannerId of bannerIds) {
    if (prunedStats.some((row) => row.bannerId === bannerId)) continue;
    const ids = prunedParticipants[bannerId];
    if (ids && ids.length > 0) {
      prunedStats.push({ bannerId, uniqueClicks: ids.length });
    }
  }
  return {
    playerBannerClickStats: prunedStats,
    playerBannerClickParticipantIds: prunedParticipants,
  };
}

export function resolveBannerUniqueClicks(
  stats: PublicBannerClickStats[] | undefined,
  bannerId: string,
): number {
  const row = stats?.find((item) => item.bannerId === bannerId);
  return row?.uniqueClicks ?? 0;
}

function sanitizeReactionWidgetStats(
  items: PublicReactionWidgetStats[] | undefined,
): PublicReactionWidgetStats[] {
  if (!Array.isArray(items)) return [];
  const deduped = new Set<string>();
  const result: PublicReactionWidgetStats[] = [];
  for (const item of items) {
    if (!item || typeof item.widgetId !== "string" || typeof item.counts !== "object") continue;
    const widgetId = item.widgetId.trim().slice(0, 80);
    if (!widgetId || deduped.has(widgetId)) continue;
    const counts: Record<string, number> = {};
    for (const [reaction, rawCount] of Object.entries(item.counts ?? {})) {
      const key = reaction.trim().slice(0, 16);
      if (!key) continue;
      const count = Number.isFinite(rawCount) ? Math.max(0, Math.trunc(rawCount)) : 0;
      counts[key] = count;
    }
    deduped.add(widgetId);
    result.push({ widgetId, counts });
    if (result.length >= 100) break;
  }
  return result;
}

/** Макс. длина подписи участника в рандомайзере (ФИО · должность · компания). */
const RANDOMIZER_PARTICIPANT_LABEL_MAX = 240;

function sanitizeRandomizerHistory(
  items: RandomizerHistoryEntry[] | undefined,
): RandomizerHistoryEntry[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item && typeof item.timestamp === "string" && Array.isArray(item.winners))
    .map((item) => ({
      timestamp: item.timestamp.trim().slice(0, 80),
      winners: item.winners
        .filter((winner): winner is string => typeof winner === "string")
        .map((winner) => winner.trim().slice(0, RANDOMIZER_PARTICIPANT_LABEL_MAX))
        .filter((winner) => winner.length > 0)
        .slice(0, 50),
      mode: (item.mode === "numbers" ? "numbers" : "names") as RandomizerMode,
    }))
    .filter((item) => item.timestamp.length > 0 && item.winners.length > 0)
    .slice(0, 200);
}

/** Сохраняем явный список модулей как есть (без авто-добавления выключенных). */
export function backfillReportModules(
  modules: ReportModuleId[],
  _fallback?: ReportModuleId[],
): ReportModuleId[] {
  return modules.slice(0, 20);
}

function sanitizeReportModules(
  items: Array<ReportModuleId | "question_results"> | undefined,
  fallback: ReportModuleId[],
): ReportModuleId[] {
  const allowed = new Set<ReportModuleId>([
    "event_header",
    "participation_summary",
    "quiz_results",
    "vote_results",
    "reactions_summary",
    "feedback_summary",
    "randomizer_summary",
    "speaker_questions_summary",
    "banners_summary",
  ]);
  if (!Array.isArray(items)) return [...fallback];
  const next: ReportModuleId[] = [];
  for (const item of items) {
    // Backward compatibility: old single block becomes two separated blocks.
    if (item === "question_results") {
      if (!next.includes("quiz_results")) next.push("quiz_results");
      if (!next.includes("vote_results")) next.push("vote_results");
      continue;
    }
    if (!allowed.has(item)) continue;
    if (!next.includes(item)) next.push(item);
  }
  if (next.length === 0) return [...fallback];
  return next.slice(0, 20);
}

export function normalizePublicViewState(
  value: Partial<PublicViewState> | undefined,
): PublicViewState {
  const base = DEFAULT_PUBLIC_VIEW_STATE;
  const mode =
    value?.mode === "question" ||
    value?.mode === "leaderboard" ||
    value?.mode === "title" ||
    value?.mode === "speaker_questions" ||
    value?.mode === "reactions" ||
    value?.mode === "randomizer" ||
    value?.mode === "photo_wall" ||
    value?.mode === "video_wall" ||
    value?.mode === "report" ||
    value?.mode === "debate_compare" ||
    value?.mode === "debate_series" ||
    value?.mode === "networking_profiles" ||
    value?.mode === "networking_stats" ||
    value?.mode === "networking_incomplete" ||
    value?.mode === "join_qr"
      ? value.mode
      : base.mode;
  const rawQuestionId =
    typeof value?.questionId === "string" && value.questionId.trim()
      ? value.questionId.trim()
      : undefined;
  const questionId = mode === "question" || mode === "debate_series" ? rawQuestionId : undefined;
  const rawDebateCompareQuestionId =
    typeof value?.debateCompareQuestionId === "string" && value.debateCompareQuestionId.trim()
      ? value.debateCompareQuestionId.trim()
      : undefined;
  const debateCompareQuestionId =
    mode === "debate_compare" ? rawDebateCompareQuestionId : undefined;
  const rawDebateSeriesId =
    typeof value?.debateSeriesId === "string" && value.debateSeriesId.trim()
      ? value.debateSeriesId.trim().slice(0, 80)
      : undefined;
  const debateSeriesId = mode === "debate_series" ? rawDebateSeriesId : undefined;
  const debateSeriesView: "cumulative" | "round" =
    value?.debateSeriesView === "round" ? "round" : "cumulative";
  const debateSeriesQuestionIds =
    mode === "debate_series" && Array.isArray(value?.debateSeriesQuestionIds)
      ? value.debateSeriesQuestionIds
          .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
          .map((id) => id.trim().slice(0, 80))
          .slice(0, 40)
      : undefined;
  const questionRevealStage: QuestionRevealStage =
    value?.questionRevealStage === "results" || value?.questionRevealStage === "options"
      ? value.questionRevealStage
      : base.questionRevealStage;
  const playerBanners = sanitizeBanners(value?.playerBanners);
  const bannerClickData = pruneBannerClickData(
    playerBanners,
    sanitizeBannerClickStats(value?.playerBannerClickStats),
    sanitizeBannerClickParticipantIds(value?.playerBannerClickParticipantIds),
  );
  const requestedActiveBannerId =
    typeof value?.activePlayerBannerId === "string" && value.activePlayerBannerId.trim()
      ? value.activePlayerBannerId.trim()
      : undefined;
  const activePlayerBannerId =
    requestedActiveBannerId && playerBanners.some((item) => item.id === requestedActiveBannerId)
      ? requestedActiveBannerId
      : undefined;
  const isAllowedTileId = (id: string) =>
    id === SPEAKER_TILE_ID ||
    id === PROGRAM_TILE_ID ||
    id === PHOTO_WALL_TILE_ID ||
    id === VIDEO_WALL_TILE_ID ||
    id === QUIZ_RESULTS_TILE_ID ||
    isQuizResultsTileId(id) ||
    playerBanners.some((x) => x.id === id);
  const ordered = Array.isArray(value?.playerTilesOrder)
    ? value.playerTilesOrder
        .filter((x): x is string => typeof x === "string")
        .map((x) => x.trim())
        .filter((x) => x.length > 0 && x.length <= 120 && isAllowedTileId(x))
    : [];
  const deduped: string[] = [];
  const quizResultTiles: string[] = [];
  for (const id of ordered) {
    if (isQuizResultsTileId(id)) {
      if (!quizResultTiles.includes(id)) quizResultTiles.push(id);
      continue;
    }
    if (!deduped.includes(id)) deduped.push(id);
  }
  for (const banner of playerBanners) {
    if (!deduped.includes(banner.id)) deduped.push(banner.id);
  }
  if (!deduped.includes(PROGRAM_TILE_ID)) deduped.push(PROGRAM_TILE_ID);
  if (!deduped.includes(SPEAKER_TILE_ID)) deduped.push(SPEAKER_TILE_ID);
  if (!deduped.includes(PHOTO_WALL_TILE_ID)) deduped.push(PHOTO_WALL_TILE_ID);
  if (!deduped.includes(VIDEO_WALL_TILE_ID)) deduped.push(VIDEO_WALL_TILE_ID);
  let playerQuizResultsSubQuizIds = sanitizeSubQuizIdList(value?.playerQuizResultsSubQuizIds, 20);
  const legacyReportVisible =
    typeof value?.playerQuizResultsTileVisible === "boolean"
      ? value.playerQuizResultsTileVisible
      : base.playerQuizResultsTileVisible;
  if (playerQuizResultsSubQuizIds.length === 0 && legacyReportVisible) {
    const legacyId =
      typeof value?.playerQuizResultsSubQuizId === "string"
        ? value.playerQuizResultsSubQuizId.trim().slice(0, 80)
        : base.playerQuizResultsSubQuizId.trim();
    if (legacyId) playerQuizResultsSubQuizIds = [legacyId];
  }
  if (quizResultTiles.length === 0 && playerQuizResultsSubQuizIds.length > 0) {
    for (const sqId of playerQuizResultsSubQuizIds) {
      const tileId = quizResultsTileIdForSubQuiz(sqId);
      if (!quizResultTiles.includes(tileId)) quizResultTiles.push(tileId);
    }
  } else if (
    quizResultTiles.length === 1 &&
    quizResultTiles[0] === QUIZ_RESULTS_TILE_ID &&
    playerQuizResultsSubQuizIds.length === 1
  ) {
    quizResultTiles[0] = quizResultsTileIdForSubQuiz(playerQuizResultsSubQuizIds[0]!);
  }
  const dedupedTilesOrder = withQuizResultsTileLast([...deduped, ...quizResultTiles]);
  return {
    mode,
    questionId,
    debateCompareQuestionId,
    debateSeriesId,
    debateSeriesView: mode === "debate_series" ? debateSeriesView : undefined,
    debateSeriesQuestionIds:
      mode === "debate_series" && debateSeriesQuestionIds && debateSeriesQuestionIds.length > 0
        ? debateSeriesQuestionIds
        : undefined,
    debateSeriesShowRounds:
      typeof value?.debateSeriesShowRounds === "boolean"
        ? value.debateSeriesShowRounds
        : base.debateSeriesShowRounds,
    questionRevealStage,
    highlightedLeadersCount: clampInt(
      value?.highlightedLeadersCount ?? base.highlightedLeadersCount,
      0,
      100,
    ),
    leaderboardSubQuizId:
      typeof value?.leaderboardSubQuizId === "string"
        ? value.leaderboardSubQuizId.trim().slice(0, 80)
        : base.leaderboardSubQuizId,
    showVoteCount:
      typeof value?.showVoteCount === "boolean" ? value.showVoteCount : base.showVoteCount,
    geoPollShowAnswerList:
      typeof value?.geoPollShowAnswerList === "boolean"
        ? value.geoPollShowAnswerList
        : base.geoPollShowAnswerList,
    geoPollRegionHeatEnabled:
      typeof value?.geoPollRegionHeatEnabled === "boolean"
        ? value.geoPollRegionHeatEnabled
        : base.geoPollRegionHeatEnabled,
    geoPollRegionHeatScale: normalizeGeoPollRegionHeatScale(
      value?.geoPollRegionHeatScale,
      base.geoPollRegionHeatScale,
    ),
    projectorTimeline: normalizeProjectorTimelineState(
      value?.projectorTimeline,
      base.projectorTimeline,
    ),
    networkingEnabled:
      typeof value?.networkingEnabled === "boolean"
        ? value.networkingEnabled
        : base.networkingEnabled,
    networkingJoinFormMode: normalizeNetworkingJoinFormMode(value?.networkingJoinFormMode),
    networkingJoinFormFields: normalizeNetworkingJoinFormFields(value?.networkingJoinFormFields),
    networkingJoinFormCopy: normalizeNetworkingJoinFormCopy(value?.networkingJoinFormCopy),
    networkingDefaultTab: normalizeNetworkingPlayerTab(value?.networkingDefaultTab),
    networkingProfileBackgroundColor: sanitizeHex6(
      value?.networkingProfileBackgroundColor,
      base.networkingProfileBackgroundColor,
    ),
    networkingProfileTextColor: sanitizeHex6(
      value?.networkingProfileTextColor,
      base.networkingProfileTextColor,
    ),
    // Пусто / legacy #1976d2 → актуальный brand primary / accent.
    networkingProjectorIconColor: sanitizeNetworkingIconColor(
      value?.networkingProjectorIconColor,
      sanitizeHex6(value?.brandPrimaryColor, base.brandPrimaryColor),
    ),
    networkingNavIconColor: sanitizeNetworkingIconColor(
      value?.networkingNavIconColor,
      sanitizeHex6(value?.brandAccentColor, base.brandAccentColor),
    ),
    networkingSpotlightGuests:
      mode === "networking_profiles" || mode === "networking_incomplete"
        ? sanitizeProjectorNetworkingSpotlightGuests(value?.networkingSpotlightGuests)
        : [],
    networkingStats:
      mode === "networking_stats"
        ? sanitizeProjectorNetworkingStats(value?.networkingStats)
        : base.networkingStats,
    showCorrectOption:
      typeof value?.showCorrectOption === "boolean"
        ? value.showCorrectOption
        : base.showCorrectOption,
    showQuestionTitle:
      typeof value?.showQuestionTitle === "boolean"
        ? value.showQuestionTitle
        : base.showQuestionTitle,
    hiddenTagTexts: Array.isArray(value?.hiddenTagTexts)
      ? value.hiddenTagTexts
          .filter((item) => typeof item === "string" && item.trim().length > 0)
          .map((item) => item.trim().slice(0, 120))
      : [...base.hiddenTagTexts],
    injectedTagWords: sanitizeCloudWords(value?.injectedTagWords, 1),
    tagCountOverrides: sanitizeCloudWords(value?.tagCountOverrides, 0),
    tagCloudManualByQuestionId: migrateLegacyTagCloudManualIntoMap(
      sanitizeTagCloudManualByQuestionId(
        value?.tagCloudManualByQuestionId ?? base.tagCloudManualByQuestionId,
      ),
      {
        questionId: typeof value?.questionId === "string" ? value.questionId : undefined,
        hiddenTagTexts: Array.isArray(value?.hiddenTagTexts) ? value.hiddenTagTexts : undefined,
        injectedTagWords: Array.isArray(value?.injectedTagWords)
          ? value.injectedTagWords
          : undefined,
        tagCountOverrides: Array.isArray(value?.tagCountOverrides)
          ? value.tagCountOverrides
          : undefined,
      },
    ),
    projectorBackground: sanitizeHex6(value?.projectorBackground, base.projectorBackground),
    cloudQuestionColor: sanitizeHex6(value?.cloudQuestionColor, base.cloudQuestionColor),
    cloudTagColors: sanitizePalette(value?.cloudTagColors, base.cloudTagColors),
    cloudTopTagColor: sanitizeHex6(value?.cloudTopTagColor, base.cloudTopTagColor),
    cloudCorrectTagColor: sanitizeHex6(value?.cloudCorrectTagColor, base.cloudCorrectTagColor),
    cloudDensity: clampInt(value?.cloudDensity ?? base.cloudDensity, 0, 100),
    cloudTagPadding: clampInt(value?.cloudTagPadding ?? base.cloudTagPadding, 0, 40),
    cloudSpiral:
      value?.cloudSpiral === "rectangular" || value?.cloudSpiral === "archimedean"
        ? value.cloudSpiral
        : base.cloudSpiral,
    cloudAnimationStrength: clampInt(
      value?.cloudAnimationStrength ?? base.cloudAnimationStrength,
      0,
      100,
    ),
    voteQuestionTextColor: sanitizeVoteQuestionTextColor(
      value?.voteQuestionTextColor,
      base.voteQuestionTextColor,
    ),
    voteOptionTextColor: sanitizeHex6(value?.voteOptionTextColor, base.voteOptionTextColor),
    voteOptionBorderColor: sanitizeVoteOptionBorderColor(
      value?.voteOptionBorderColor,
      base.voteOptionBorderColor,
    ),
    voteProgressTrackColor: sanitizeHex6(
      value?.voteProgressTrackColor,
      base.voteProgressTrackColor,
    ),
    voteProgressBarColor: sanitizeVoteFillColor(
      value?.voteProgressBarColor,
      base.voteProgressBarColor,
    ),
    geoPollMarkerColor: sanitizeHex6(value?.geoPollMarkerColor, base.geoPollMarkerColor),
    geoPollRegionFillIdle: sanitizeHex6(value?.geoPollRegionFillIdle, base.geoPollRegionFillIdle),
    geoPollRegionFillVoted: sanitizeHex6(
      value?.geoPollRegionFillVoted,
      base.geoPollRegionFillVoted,
    ),
    geoPollRegionStrokeIdle: sanitizeHex6(
      value?.geoPollRegionStrokeIdle,
      base.geoPollRegionStrokeIdle,
    ),
    geoPollRegionStrokeVoted: sanitizeHex6(
      value?.geoPollRegionStrokeVoted,
      base.geoPollRegionStrokeVoted,
    ),
    geoPollScreenBackground: sanitizeGeoPollScreenBackground(
      value?.geoPollScreenBackground,
      base.geoPollScreenBackground,
    ),
    showFirstCorrectAnswerer:
      typeof value?.showFirstCorrectAnswerer === "boolean"
        ? value.showFirstCorrectAnswerer
        : base.showFirstCorrectAnswerer,
    firstCorrectWinnersCount: clampInt(
      value?.firstCorrectWinnersCount ?? base.firstCorrectWinnersCount,
      1,
      20,
    ),
    speakerQuestionsEnabled:
      typeof value?.speakerQuestionsEnabled === "boolean"
        ? value.speakerQuestionsEnabled
        : base.speakerQuestionsEnabled,
    ...(() => {
      const normalizedSessions = normalizeSpeakerQuestionSessions({
        sessions: value?.speakerQuestionSessions ?? base.speakerQuestionSessions,
        activeSpeakerSessionId:
          value?.activeSpeakerSessionId !== undefined
            ? value.activeSpeakerSessionId
            : base.activeSpeakerSessionId,
        speakers:
          value?.speakerQuestionsSpeakers !== undefined
            ? value.speakerQuestionsSpeakers
            : base.speakerQuestionsSpeakers,
      });
      return {
        speakerQuestionSessions: normalizedSessions.sessions,
        activeSpeakerSessionId: normalizedSessions.activeSpeakerSessionId,
        speakerQuestionsSpeakers: normalizedSessions.speakers,
      };
    })(),
    speakerQuestionsReactions: Array.isArray(value?.speakerQuestionsReactions)
      ? value.speakerQuestionsReactions
          .filter((item) => typeof item === "string")
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
          .slice(0, 12)
      : [...base.speakerQuestionsReactions],
    speakerQuestionsShowAuthorOnScreen:
      typeof value?.speakerQuestionsShowAuthorOnScreen === "boolean"
        ? value.speakerQuestionsShowAuthorOnScreen
        : base.speakerQuestionsShowAuthorOnScreen,
    speakerQuestionsShowRecipientOnScreen:
      typeof value?.speakerQuestionsShowRecipientOnScreen === "boolean"
        ? value.speakerQuestionsShowRecipientOnScreen
        : base.speakerQuestionsShowRecipientOnScreen,
    speakerQuestionsShowReactionsOnScreen:
      typeof value?.speakerQuestionsShowReactionsOnScreen === "boolean"
        ? value.speakerQuestionsShowReactionsOnScreen
        : base.speakerQuestionsShowReactionsOnScreen,
    speakerQuestionsAllowAllSpeakersTarget:
      typeof value?.speakerQuestionsAllowAllSpeakersTarget === "boolean"
        ? value.speakerQuestionsAllowAllSpeakersTarget
        : base.speakerQuestionsAllowAllSpeakersTarget,
    speakerQuestionsModeratorShowAll:
      typeof value?.speakerQuestionsModeratorShowAll === "boolean"
        ? value.speakerQuestionsModeratorShowAll
        : base.speakerQuestionsModeratorShowAll,
    showEventTitleOnPlayer:
      typeof value?.showEventTitleOnPlayer === "boolean"
        ? value.showEventTitleOnPlayer
        : base.showEventTitleOnPlayer,
    playerAutoJoinRandomNickname:
      typeof value?.playerAutoJoinRandomNickname === "boolean"
        ? value.playerAutoJoinRandomNickname
        : base.playerAutoJoinRandomNickname,
    playerBanners,
    playerBannerClickStats: bannerClickData.playerBannerClickStats,
    playerBannerClickParticipantIds: bannerClickData.playerBannerClickParticipantIds,
    activePlayerBannerId,
    speakerTileText:
      typeof value?.speakerTileText === "string"
        ? value.speakerTileText.trim().slice(0, 120)
        : base.speakerTileText,
    speakerTileBackgroundColor: sanitizeHex6(
      value?.speakerTileBackgroundColor,
      base.speakerTileBackgroundColor,
    ),
    speakerTileTextColor: sanitizeHex6(value?.speakerTileTextColor, base.speakerTileTextColor),
    speakerTileVisible:
      typeof value?.speakerTileVisible === "boolean"
        ? value.speakerTileVisible
        : base.speakerTileVisible,
    programTileText:
      typeof value?.programTileText === "string"
        ? value.programTileText.trim().slice(0, 120)
        : base.programTileText,
    programTileBackgroundColor: sanitizeHex6(
      value?.programTileBackgroundColor,
      base.programTileBackgroundColor,
    ),
    programTileTextColor: sanitizeHex6(value?.programTileTextColor, base.programTileTextColor),
    programTileLinkUrl: sanitizeExternalHttpUrl(
      typeof value?.programTileLinkUrl === "string"
        ? value.programTileLinkUrl
        : base.programTileLinkUrl,
    ),
    programTileVisible:
      typeof value?.programTileVisible === "boolean"
        ? value.programTileVisible
        : base.programTileVisible,
    photoWallTileVisible:
      typeof value?.photoWallTileVisible === "boolean"
        ? value.photoWallTileVisible
        : base.photoWallTileVisible,
    videoWallTileVisible:
      typeof value?.videoWallTileVisible === "boolean"
        ? value.videoWallTileVisible
        : base.videoWallTileVisible,
    videoWallTileCoverUrl: sanitizeVideoWallPosterUrl(value?.videoWallTileCoverUrl),
    playerQuizResultsTileText:
      typeof value?.playerQuizResultsTileText === "string"
        ? value.playerQuizResultsTileText.trim().slice(0, 120)
        : base.playerQuizResultsTileText,
    playerQuizResultsTileBackgroundColor: sanitizeHex6(
      value?.playerQuizResultsTileBackgroundColor,
      base.playerQuizResultsTileBackgroundColor,
    ),
    playerQuizResultsTileTextColor: sanitizeHex6(
      value?.playerQuizResultsTileTextColor,
      base.playerQuizResultsTileTextColor,
    ),
    playerQuizResultsSubQuizIds,
    playerQuizResultsSubQuizId:
      playerQuizResultsSubQuizIds[0] ??
      (typeof value?.playerQuizResultsSubQuizId === "string"
        ? value.playerQuizResultsSubQuizId.trim().slice(0, 80)
        : base.playerQuizResultsSubQuizId),
    playerQuizResultsTileVisible:
      playerQuizResultsSubQuizIds.length > 0 ||
      (typeof value?.playerQuizResultsTileVisible === "boolean"
        ? value.playerQuizResultsTileVisible
        : base.playerQuizResultsTileVisible),
    playerTilesOrder: dedupedTilesOrder,
    playerTilesGridColumns:
      value?.playerTilesGridColumns === 2 || value?.playerTilesGridColumns === 3
        ? value.playerTilesGridColumns
        : base.playerTilesGridColumns,
    reactionsOverlayText:
      typeof value?.reactionsOverlayText === "string"
        ? value.reactionsOverlayText.trim().slice(0, 120)
        : base.reactionsOverlayText,
    reactionsWidgets: sanitizeReactionWidgets(value?.reactionsWidgets),
    reactionsWidgetStats: sanitizeReactionWidgetStats(value?.reactionsWidgetStats),
    playerVisibleResultQuestionIds: Array.isArray(value?.playerVisibleResultQuestionIds)
      ? value.playerVisibleResultQuestionIds
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
          .slice(0, 200)
      : [...base.playerVisibleResultQuestionIds],
    playerVisibleDebateSeriesIds: Array.isArray(value?.playerVisibleDebateSeriesIds)
      ? value.playerVisibleDebateSeriesIds
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
          .slice(0, 50)
      : [...base.playerVisibleDebateSeriesIds],
    playerVoteOptionTextColor: sanitizeHex6(
      value?.playerVoteOptionTextColor,
      base.playerVoteOptionTextColor,
    ),
    playerVoteProgressTrackColor: sanitizeHex6(
      value?.playerVoteProgressTrackColor,
      base.playerVoteProgressTrackColor,
    ),
    playerVoteProgressBarColor: sanitizeHex6(
      value?.playerVoteProgressBarColor,
      base.playerVoteProgressBarColor,
    ),
    projectorJoinQrVisible:
      typeof value?.projectorJoinQrVisible === "boolean"
        ? value.projectorJoinQrVisible
        : base.projectorJoinQrVisible,
    projectorBrowserZoom: clampProjectorBrowserZoom(
      value?.projectorBrowserZoom ??
        (value as { projectorBrowserZoomPercent?: unknown } | undefined)
          ?.projectorBrowserZoomPercent,
      base.projectorBrowserZoom,
    ),
    projectorContentMaxWidthPx: clampProjectorContentMaxWidthPx(
      value?.projectorContentMaxWidthPx,
      base.projectorContentMaxWidthPx,
    ),
    projectorJoinQrOverlayVisible:
      typeof value?.projectorJoinQrOverlayVisible === "boolean"
        ? value.projectorJoinQrOverlayVisible
        : typeof value?.projectorJoinQrVisible === "boolean"
          ? value.projectorJoinQrVisible
          : base.projectorJoinQrOverlayVisible,
    projectorJoinQrText:
      typeof value?.projectorJoinQrText === "string"
        ? value.projectorJoinQrText.trim().slice(0, PROJECTOR_JOIN_QR_TEXT_MAX_LENGTH)
        : base.projectorJoinQrText,
    projectorJoinQrTextColor: sanitizeHex6(
      value?.projectorJoinQrTextColor,
      base.projectorJoinQrTextColor,
    ),
    projectorJoinQrOverlaySizePx: clampInt(
      value?.projectorJoinQrOverlaySizePx ?? base.projectorJoinQrOverlaySizePx,
      48,
      480,
    ),
    projectorJoinQrOverlayInsetVerticalPx: clampInt(
      value?.projectorJoinQrOverlayInsetVerticalPx ??
        value?.projectorJoinQrOverlayInsetPx ??
        base.projectorJoinQrOverlayInsetVerticalPx,
      0,
      200,
    ),
    projectorJoinQrOverlayInsetHorizontalPx: clampInt(
      value?.projectorJoinQrOverlayInsetHorizontalPx ??
        value?.projectorJoinQrOverlayInsetPx ??
        base.projectorJoinQrOverlayInsetHorizontalPx,
      0,
      200,
    ),
    projectorJoinQrOverlayInsetPx: clampInt(
      value?.projectorJoinQrOverlayInsetPx ?? base.projectorJoinQrOverlayInsetPx,
      0,
      200,
    ),
    projectorJoinQrOverlayCorner: sanitizeProjectorJoinQrOverlayCorner(
      value?.projectorJoinQrOverlayCorner,
      base.projectorJoinQrOverlayCorner,
    ),
    randomizerMode: value?.randomizerMode === "numbers" ? "numbers" : base.randomizerMode,
    randomizerListMode:
      value?.randomizerListMode === "participants_only"
        ? "participants_only"
        : base.randomizerListMode,
    randomizerTitle:
      typeof value?.randomizerTitle === "string"
        ? value.randomizerTitle.trim().slice(0, 120)
        : base.randomizerTitle,
    randomizerNamesText: (() => {
      const listMode =
        value?.randomizerListMode === "participants_only"
          ? "participants_only"
          : base.randomizerListMode;
      if (listMode === "participants_only") return "";
      if (typeof value?.randomizerNamesText === "string") {
        return value.randomizerNamesText.slice(0, 150_000);
      }
      return base.randomizerNamesText;
    })(),
    randomizerMinNumber: clampInt(
      value?.randomizerMinNumber ?? base.randomizerMinNumber,
      -1000000,
      1000000,
    ),
    randomizerMaxNumber: clampInt(
      value?.randomizerMaxNumber ?? base.randomizerMaxNumber,
      -1000000,
      1000000,
    ),
    randomizerWinnersCount: clampInt(
      value?.randomizerWinnersCount ?? base.randomizerWinnersCount,
      1,
      500,
    ),
    randomizerExcludeWinners:
      typeof value?.randomizerExcludeWinners === "boolean"
        ? value.randomizerExcludeWinners
        : base.randomizerExcludeWinners,
    randomizerSelectedWinners: Array.isArray(value?.randomizerSelectedWinners)
      ? value.randomizerSelectedWinners
          .filter((winner): winner is string => typeof winner === "string")
          .map((winner) => winner.trim().slice(0, RANDOMIZER_PARTICIPANT_LABEL_MAX))
          .filter((winner) => winner.length > 0)
          .slice(0, 10000)
      : [...base.randomizerSelectedWinners],
    randomizerCurrentWinners: Array.isArray(value?.randomizerCurrentWinners)
      ? value.randomizerCurrentWinners
          .filter((winner): winner is string => typeof winner === "string")
          .map((winner) => winner.trim().slice(0, RANDOMIZER_PARTICIPANT_LABEL_MAX))
          .filter((winner) => winner.length > 0)
          .slice(0, 500)
      : [...base.randomizerCurrentWinners],
    randomizerAnimationPool: Array.isArray(value?.randomizerAnimationPool)
      ? value.randomizerAnimationPool
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim().slice(0, RANDOMIZER_PARTICIPANT_LABEL_MAX))
          .filter((item) => item.length > 0)
          .slice(0, 10000)
      : [...base.randomizerAnimationPool],
    randomizerHistory: sanitizeRandomizerHistory(value?.randomizerHistory),
    randomizerRunId: clampInt(value?.randomizerRunId ?? base.randomizerRunId, 0, 1000000000),
    photoWallBaseUrl: sanitizePhotoWallBaseUrl(value?.photoWallBaseUrl),
    photoWallImageCount: clampPhotoWallImageCount(value?.photoWallImageCount),
    photoWallImageExt: sanitizePhotoWallImageExt(value?.photoWallImageExt),
    photoWallGridColumns: clampPhotoWallGridColumns(value?.photoWallGridColumns),
    photoWallAnimate:
      typeof value?.photoWallAnimate === "boolean" ? value.photoWallAnimate : base.photoWallAnimate,
    photoWallKenBurns:
      typeof value?.photoWallKenBurns === "boolean"
        ? value.photoWallKenBurns
        : base.photoWallKenBurns,
    videoWallHorizontalItems: sanitizeVideoWallItems(value?.videoWallHorizontalItems),
    videoWallHorizontalPosterUrl: sanitizeVideoWallPosterUrl(value?.videoWallHorizontalPosterUrl),
    videoWallVerticalItems: sanitizeVideoWallItems(value?.videoWallVerticalItems),
    videoWallVerticalPosterUrl: sanitizeVideoWallPosterUrl(value?.videoWallVerticalPosterUrl),
    videoWallProjectorShowHorizontal:
      typeof value?.videoWallProjectorShowHorizontal === "boolean"
        ? value.videoWallProjectorShowHorizontal
        : base.videoWallProjectorShowHorizontal,
    videoWallProjectorShowVertical:
      typeof value?.videoWallProjectorShowVertical === "boolean"
        ? value.videoWallProjectorShowVertical
        : base.videoWallProjectorShowVertical,
    videoWallProjectorMaxVideos: clampVideoWallProjectorMaxVideos(
      value?.videoWallProjectorMaxVideos ?? base.videoWallProjectorMaxVideos,
    ),
    videoWallProjectorActiveSeconds: clampVideoWallProjectorActiveSeconds(
      value?.videoWallProjectorActiveSeconds ?? base.videoWallProjectorActiveSeconds,
    ),
    videoWallProjectorFreezeSeconds: clampVideoWallProjectorFreezeSeconds(
      value?.videoWallProjectorFreezeSeconds ?? base.videoWallProjectorFreezeSeconds,
    ),
    reportTitle:
      typeof value?.reportTitle === "string"
        ? value.reportTitle.trim().slice(0, 120)
        : base.reportTitle,
    reportModules: sanitizeReportModules(value?.reportModules, base.reportModules),
    reportVoteQuestionIds: Array.isArray(value?.reportVoteQuestionIds)
      ? value.reportVoteQuestionIds
          .filter((id): id is string => typeof id === "string")
          .map((id) => id.trim())
          .filter((id) => id.length > 0)
          .slice(0, 400)
      : [...base.reportVoteQuestionIds],
    reportQuizQuestionIds: Array.isArray(value?.reportQuizQuestionIds)
      ? value.reportQuizQuestionIds
          .filter((id): id is string => typeof id === "string")
          .map((id) => id.trim())
          .filter((id) => id.length > 0)
          .slice(0, 400)
      : [...base.reportQuizQuestionIds],
    reportQuizSubQuizIds: Array.isArray(value?.reportQuizSubQuizIds)
      ? value.reportQuizSubQuizIds
          .filter((id): id is string => typeof id === "string")
          .map((id) => id.trim())
          .filter((id) => id.length > 0)
          .slice(0, 400)
      : [...base.reportQuizSubQuizIds],
    reportSubQuizHideParticipantTableIds: Array.isArray(value?.reportSubQuizHideParticipantTableIds)
      ? value.reportSubQuizHideParticipantTableIds
          .filter((id): id is string => typeof id === "string")
          .map((id) => id.trim())
          .filter((id) => id.length > 0)
          .slice(0, 400)
      : [...base.reportSubQuizHideParticipantTableIds],
    reportRandomizerRunIds: Array.isArray(value?.reportRandomizerRunIds)
      ? value.reportRandomizerRunIds
          .filter((id): id is string => typeof id === "string")
          .map((id) => id.trim())
          .filter((id) => id === "current" || /^history:\d{1,4}$/.test(id))
          .slice(0, 200)
      : [...base.reportRandomizerRunIds],
    reportReactionsWidgetIds: Array.isArray(value?.reportReactionsWidgetIds)
      ? value.reportReactionsWidgetIds
          .filter((id): id is string => typeof id === "string")
          .map((id) => id.trim())
          .filter((id) => id.length > 0)
          .slice(0, 200)
      : [...base.reportReactionsWidgetIds],
    reportSpeakerQuestionIds: Array.isArray(value?.reportSpeakerQuestionIds)
      ? value.reportSpeakerQuestionIds
          .filter((id): id is string => typeof id === "string")
          .map((id) => id.trim())
          .filter((id) => id.length > 0)
          .slice(0, 400)
      : [...base.reportSpeakerQuestionIds],
    reportFeedbackFormIds: Array.isArray(value?.reportFeedbackFormIds)
      ? value.reportFeedbackFormIds
          .filter((id): id is string => typeof id === "string")
          .map((id) => id.trim())
          .filter((id) => id.length > 0)
          .slice(0, 200)
      : [...base.reportFeedbackFormIds],
    reportPublished:
      typeof value?.reportPublished === "boolean" ? value.reportPublished : base.reportPublished,
    brandPrimaryColor: sanitizeHex6(value?.brandPrimaryColor, base.brandPrimaryColor),
    brandAccentColor: sanitizeHex6(value?.brandAccentColor, base.brandAccentColor),
    brandSurfaceColor: sanitizeHex6(value?.brandSurfaceColor, base.brandSurfaceColor),
    brandTextColor: sanitizeHex6(value?.brandTextColor, base.brandTextColor),
    brandInputTextColor: sanitizeHex6(value?.brandInputTextColor, base.brandInputTextColor),
    brandFontFamily: sanitizeBrandFontFamily(value?.brandFontFamily, base.brandFontFamily),
    brandFontUrl: (() => {
      const family = sanitizeBrandFontFamily(value?.brandFontFamily, base.brandFontFamily);
      const url = sanitizeBrandUrl(value?.brandFontUrl ?? base.brandFontUrl);
      if (isBuiltinBrandFontFamily(family) && isMediaBrandFontUrl(url)) return "";
      return url;
    })(),
    brandFontUrls: (() => {
      const family = sanitizeBrandFontFamily(value?.brandFontFamily, base.brandFontFamily);
      if (isBuiltinBrandFontFamily(family)) return [];
      const fromPatch = filterMediaBrandFontUrls(
        sanitizeBrandFontUrls(value?.brandFontUrls, base.brandFontUrls ?? []),
      );
      if (fromPatch.length > 0) return fromPatch;
      const primary = sanitizeBrandUrl(value?.brandFontUrl ?? base.brandFontUrl);
      return isMediaBrandFontUrl(primary) ? [primary] : [];
    })(),
    projectorQuestionFontFamily: sanitizeOptionalBrandFontFamily(
      value?.projectorQuestionFontFamily ?? base.projectorQuestionFontFamily,
    ),
    projectorQuestionFontUrl: (() => {
      const family = sanitizeOptionalBrandFontFamily(
        value?.projectorQuestionFontFamily ?? base.projectorQuestionFontFamily,
      );
      if (!family || isBuiltinBrandFontFamily(family)) return "";
      const url = sanitizeBrandUrl(
        value?.projectorQuestionFontUrl ?? base.projectorQuestionFontUrl,
      );
      if (isMediaBrandFontUrl(url)) return url;
      return "";
    })(),
    projectorQuestionFontUrls: (() => {
      const family = sanitizeOptionalBrandFontFamily(
        value?.projectorQuestionFontFamily ?? base.projectorQuestionFontFamily,
      );
      if (!family || isBuiltinBrandFontFamily(family)) return [];
      const fromPatch = filterMediaBrandFontUrls(
        sanitizeBrandFontUrls(
          value?.projectorQuestionFontUrls,
          base.projectorQuestionFontUrls ?? [],
        ),
      );
      if (fromPatch.length > 0) return fromPatch;
      const primary = sanitizeBrandUrl(
        value?.projectorQuestionFontUrl ?? base.projectorQuestionFontUrl,
      );
      return isMediaBrandFontUrl(primary) ? [primary] : [];
    })(),
    brandLogoUrl: sanitizeBrandUrl(value?.brandLogoUrl),
    brandPlayerBackgroundImageUrl: sanitizeBrandUrl(
      value?.brandPlayerBackgroundImageUrl ?? value?.brandBackgroundImageUrl,
    ),
    brandPlayerBackgroundAnchor: sanitizeBrandBackgroundAnchor(
      value?.brandPlayerBackgroundAnchor,
      base.brandPlayerBackgroundAnchor,
    ),
    brandProjectorBackgroundImageUrl: sanitizeBrandUrl(
      value?.brandProjectorBackgroundImageUrl ?? value?.brandBackgroundImageUrl,
    ),
    brandProjectorBackgroundAnchor: sanitizeBrandBackgroundAnchor(
      value?.brandProjectorBackgroundAnchor,
      base.brandProjectorBackgroundAnchor,
    ),
    brandBodyBackgroundColor: sanitizeHex6(
      value?.brandBodyBackgroundColor,
      base.brandBodyBackgroundColor,
    ),
    brandTheme: sanitizeBrandThemeId(value?.brandTheme ?? base.brandTheme),
    appliedEventThemeName:
      typeof value?.appliedEventThemeName === "string"
        ? value.appliedEventThemeName.trim().slice(0, 120)
        : undefined,
    appliedEventThemeKey: sanitizeAppliedEventThemeKey(
      value?.appliedEventThemeKey ?? base.appliedEventThemeKey,
    ),
  };
}

export type ProjectorLeaderboardRow = {
  participantId: string;
  nickname: string;
  score: number;
  totalResponseMs: number;
};

export type ProjectorLeaderboardBySubQuiz = {
  subQuizId: string;
  title?: string;
  rows: ProjectorLeaderboardRow[];
};

/** Строки лидерборда для проектора: по выбранному сабквизу; без id — первый в списке. */
export function resolveProjectorLeaderboardRows(
  leaderboardsBySubQuiz: ProjectorLeaderboardBySubQuiz[],
  preferredSubQuizId: string | undefined,
  legacyLeaderboard: ProjectorLeaderboardRow[] = [],
): ProjectorLeaderboardRow[] {
  const boards = leaderboardsBySubQuiz ?? [];
  const pref = preferredSubQuizId?.trim();
  if (pref) {
    if (boards.length === 0) return [];
    const hit = boards.find((b) => b.subQuizId === pref);
    return hit?.rows ?? [];
  }
  if (boards.length > 0) return boards[0]?.rows ?? [];
  return legacyLeaderboard;
}

export {
  DEFAULT_VOTE_OPTION_BORDER_COLOR,
  isValidVoteOptionBorderColor,
  sanitizeVoteOptionBorderColor,
  voteOptionBorderColorToPickerHex,
} from "./voteOptionBorderColor.js";

export {
  buildVoteFillGradient,
  buildVoteQuestionTextGradient,
  isValidVoteFillColor,
  isValidVoteQuestionTextColor,
  isVoteFillGradient,
  isVoteQuestionTextGradient,
  parseVoteFillGradient,
  parseVoteQuestionTextGradient,
  sanitizeVoteFillColor,
  sanitizeVoteQuestionTextColor,
  voteFillOutlineColor,
  voteProgressBarFillStyle,
  voteProgressTrackBackground,
  voteQuestionTextTypographyStyle,
  VOTE_FILL_GRADIENT_RE,
  VOTE_MIN_BAR_DISPLAY_PERCENT,
  VOTE_PROGRESS_TRACK_OPACITY,
  VOTE_QUESTION_TEXT_GRADIENT_RE,
} from "./voteQuestionTextStyle.js";

export {
  inferQuestionUseImages,
  optionHasImage,
  optionHasTextOrImage,
  optionImageUrl,
  optionText,
  optionTextTrimmed,
  questionHasOptionImages,
} from "./voteOptionContent.js";

export type { BrandThemeId, BrandThemeVisualState } from "./brandThemes.js";
export {
  DEFAULT_BRAND_THEME_ID,
  getBrandThemeVisualPatch,
  getBrandThemeVisualPreset,
  getDefaultBrandThemeVisual,
  getMeyouBrandThemeVisual,
  sanitizeBrandThemeId,
} from "./brandThemes.js";

export type { EventThemeBranding, EventThemeBrandingPatch } from "./eventThemeBranding.js";
export {
  eventThemeBrandingToPublicViewPatch,
  sanitizeAppliedEventThemeKey,
  pickEventThemeBrandingFromPublicView,
} from "./eventThemeBranding.js";

export function normalizeEventThemeBranding(raw: unknown): EventThemeBranding {
  const partial =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Partial<PublicViewState>)
      : undefined;
  return pickEventThemeBrandingFromPublicView(normalizePublicViewState(partial));
}

export function mergePublicViewState(
  prev: PublicViewState,
  patch: PublicViewPatch,
): PublicViewState {
  const merged = normalizePublicViewState({ ...prev, ...patch });
  const nextMode = merged.mode;

  /** Накопительный итог серии держит seed `questionId`; патч вроде `debateSeriesShowRounds` не должен его сбрасывать. */
  if (nextMode === "debate_series") {
    if (typeof patch.questionId === "string" && patch.questionId.trim()) {
      merged.questionId = patch.questionId.trim();
    }
    if (patch.questionRevealStage === undefined) {
      merged.questionRevealStage = "results";
    }
    return withProjectorTagCloudFields(merged);
  }

  if (nextMode !== "question") {
    merged.questionId = undefined;
    merged.questionRevealStage = "options";
    return withProjectorTagCloudFields(merged);
  }

  /** Явный непустой id в патче перезаписывает; иначе оставляем merged.questionId из normalize({ ...prev, ...patch }). */
  if (typeof patch.questionId === "string" && patch.questionId.trim()) {
    merged.questionId = patch.questionId.trim();
  }
  if (
    typeof patch.questionId === "string" &&
    patch.questionId.trim() &&
    patch.questionId.trim() !== prev.questionId &&
    patch.questionRevealStage === undefined
  ) {
    merged.questionRevealStage = "options";
  }
  return withProjectorTagCloudFields(merged);
}

export {
  BUILTIN_BRAND_FONT_FAMILIES,
  filterMediaBrandFontUrls,
  inferCssFontFormat,
  inferFontFaceDescriptor,
  isBuiltinBrandFontFamily,
  isMediaBrandFontUrl,
  sanitizeBrandFontUrls,
  type BrandFontFaceDescriptor,
} from "./brandFontFaces.js";

export {
  SYSTEM_EVENT_THEME_IDS,
  brandThemeIdFromSystemEventThemeId,
  isSystemEventThemeId,
  systemEventThemeDisplayName,
  systemEventThemeStorageName,
  type SystemEventThemeId,
} from "./systemEventThemes.js";

export {
  prunePlayerUiRefsForRoom,
  prunePublicViewForRoomContent,
  playerUiRefsChanged,
  publicViewRoomPruneChanged,
  type PlayerUiRefsSlice,
  type PublicViewRoomPruneSlice,
} from "./prunePlayerUiRefs.js";
export {
  isBrandingEmitGuardPublicViewStateKey,
  isPlayerOnlyPublicViewPatch,
  isPlayerOnlyPublicViewStateKey,
  pickProjectorPublicViewState,
  projectorPublicViewChanged,
  projectorPublicViewFingerprint,
} from "./projectorPublicView.js";
export {
  computeTemperatureWeightedAverage,
  clampTemperatureScaleValue,
  roundTemperatureScaleValue,
  formatTemperatureScaleValue,
  formatTemperatureScaleLabel,
  DEFAULT_TEMPERATURE_OPTION_WEIGHTS,
  TEMPERATURE_SCALE_MIN,
  TEMPERATURE_SCALE_MAX,
} from "./temperatureVote.js";
export {
  FACT_OPTION_COUNT,
  DEFAULT_FACT_OPTION_LABELS,
  DEFAULT_FACT_PROJECTOR_ORIENTATION,
  normalizeFactProjectorOrientation,
  computeFactPrimaryPercent,
  roundFactPercent,
} from "./factVote.js";
export type { FactProjectorOrientation } from "./factVote.js";
export {
  formatVoteDistributionPercent,
  voteDistributionPercentWidth,
} from "./voteDistributionPercent.js";
export {
  SPEAKER_ALL_TARGET,
  SPEAKER_NOT_SELECTED,
  isKnownSpeakerTargetValue,
  isSpeakerRecipientHiddenFromAudience,
  shouldShowSpeakerRecipientToAudience,
} from "./speakerQuestionTargets.js";
