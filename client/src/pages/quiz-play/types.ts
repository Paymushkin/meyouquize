import type {
  NetworkingJoinFormCopy,
  NetworkingJoinFormFields,
  NetworkingJoinFormMode,
  NetworkingPlayerTab,
} from "@meyouquize/shared";
import type { ActiveFeedbackForm } from "../../types/feedback";

export type ActiveQuestion = {
  id: string;
  text: string;
  imageUrl?: string;
  type: "single" | "multi" | "tag_cloud" | "ranking" | "temperature" | "fact";
  scoringMode?: "poll" | "quiz";
  /** Для ranking: квиз с эталоном или жюри (без зачёта в лидерборде) */
  rankingKind?: "quiz" | "jury";
  /** Баллы за 1-е, 2-е, … место в ответе (длина = числу вариантов) */
  rankingPointsByRank?: number[];
  /** Кастомная подсказка игроку для ранжирования (если не задана — дефолтный текст). */
  rankingPlayerHint?: string;
  /** Подсказка игроку для облака тегов (если пусто — не показывать). */
  tagCloudPlayerHint?: string;
  /** Geo poll: id словаря автодополнения. */
  geoPollDictionary?: string;
  /** Side-by-side дебаты на проекторе. */
  projectorDebateLayout?: boolean;
  maxAnswers?: number;
  options: Array<{ id: string; text: string; imageUrl?: string; color?: string }>;
  isClosed: boolean;
  /** Порядковый номер вопроса в сабквизе (1-based), с сервера. */
  stepIndex?: number;
  /** Число вопросов в сабквизе. */
  stepTotal?: number;
};

export type ReactionType = string;

export type ReactionSessionHistoryItem = {
  id: string;
  startedAt: string;
  endsAt: string;
  reactions: string[];
  counts: Record<string, number>;
  uniqueReactorsByReaction: Record<string, number>;
  totalReactions: number;
  uniqueReactors: number;
};

export type ReactionSession = {
  id: string;
  quizId: string;
  isActive: boolean;
  startedAt: string;
  endsAt: string;
  reactions: string[];
  counts: Record<string, number>;
  uniqueReactorsByReaction: Record<string, number>;
  totalReactions: number;
  uniqueReactors: number;
  history: ReactionSessionHistoryItem[];
};

export type PlayerVisibleResultOptionStat = {
  optionId: string;
  /** Image-only варианты / ручные override могут прийти без текста. */
  text?: string;
  imageUrl?: string;
  count: number;
  isCorrect: boolean;
  avgRank?: number;
  avgScore?: number;
  totalScore?: number;
  weight?: number;
};

export type PlayerVisibleResultTile = {
  questionId: string;
  text: string;
  imageUrl?: string;
  type: "single" | "multi" | "ranking" | "temperature" | "fact";
  rankingProjectorMetric?: "avg_rank" | "avg_score" | "total_score";
  temperatureValue?: number | null;
  temperatureSubtitle?: string | null;
  factProjectorOrientation?: "vertical" | "horizontal";
  optionStats: PlayerVisibleResultOptionStat[];
};

export type PlayerSubQuizReportQuestionRow = {
  questionId: string;
  order: number;
  text: string;
  type: "single" | "multi" | "tag_cloud" | "ranking" | "temperature" | "fact";
  scoringMode: "poll" | "quiz";
  points: number;
  scoreAwarded: number | null;
  userAnswerText: string;
  correctAnswerText: string;
};

export type PlayerSubQuizReportPayload = {
  subQuizId: string;
  title: string;
  totalScore: number;
  questions: PlayerSubQuizReportQuestionRow[];
  leaderboardPlace: number | null;
  leaderboardTotal: number;
};

export type QuizState = {
  id: string;
  title: string;
  showEventTitleOnPlayer?: boolean;
  playerAutoJoinRandomNickname?: boolean;
  /** Опциональный модуль нетворкинга внутри квиза. */
  networkingEnabled?: boolean;
  /** Форма входа при нетворкинге: interactive | networking | pharma. */
  networkingJoinFormMode?: NetworkingJoinFormMode;
  networkingJoinFormFields?: NetworkingJoinFormFields;
  networkingJoinFormCopy?: NetworkingJoinFormCopy;
  networkingDefaultTab?: NetworkingPlayerTab;
  playerBanners?: Array<{
    id: string;
    linkUrl: string;
    backgroundUrl: string;
    size: "2x1" | "1x1" | "full";
    isVisible: boolean;
    visualStyle?: "image" | "tile";
    text?: string;
    backgroundColor?: string;
    textColor?: string;
  }>;
  activePlayerBannerId?: string;
  speakerTileText?: string;
  speakerTileBackgroundColor?: string;
  speakerTileTextColor?: string;
  speakerTileVisible?: boolean;
  programTileText?: string;
  programTileBackgroundColor?: string;
  programTileTextColor?: string;
  programTileLinkUrl?: string;
  programTileVisible?: boolean;
  photoWallBaseUrl?: string;
  photoWallImageCount?: number;
  photoWallImageExt?: "jpeg" | "jpg" | "png" | "webp";
  photoWallTileVisible?: boolean;
  videoWallHorizontalItems?: Array<{ id: string; url: string; title: string }>;
  videoWallHorizontalPosterUrl?: string;
  videoWallVerticalItems?: Array<{ id: string; url: string; title: string }>;
  videoWallVerticalPosterUrl?: string;
  videoWallTileVisible?: boolean;
  videoWallTileCoverUrl?: string;
  playerQuizResultsTileVisible?: boolean;
  playerQuizResultsTileText?: string;
  playerQuizResultsTileBackgroundColor?: string;
  playerQuizResultsTileTextColor?: string;
  playerQuizResultsSubQuizId?: string;
  playerQuizResultsSubQuizIds?: string[];
  /** Сабквизы с названиями — для подписи плитки «Мой квиз» у игрока */
  playerSubQuizzes?: Array<{ id: string; title: string }>;
  playerVoteOptionTextColor?: string;
  playerVoteProgressTrackColor?: string;
  playerVoteProgressBarColor?: string;
  playerVisibleResults?: PlayerVisibleResultTile[];
  playerTilesOrder?: string[];
  playerTilesGridColumns?: 2 | 3;
  brandPrimaryColor?: string;
  brandAccentColor?: string;
  brandSurfaceColor?: string;
  brandTextColor?: string;
  brandInputTextColor?: string;
  brandFontFamily?: string;
  brandFontUrl?: string;
  brandFontUrls?: string[];
  brandLogoUrl?: string;
  brandPlayerBackgroundImageUrl?: string;
  brandPlayerBackgroundAnchor?: import("@meyouquize/shared").BrandBackgroundAnchor;
  brandProjectorBackgroundImageUrl?: string;
  brandProjectorBackgroundAnchor?: import("@meyouquize/shared").BrandBackgroundAnchor;
  brandBodyBackgroundColor?: string;
  networkingProfileBackgroundColor?: string;
  networkingProfileTextColor?: string;
  networkingNavIconColor?: string;
  reactionSession?: ReactionSession | null;
  status: string;
  /** Сумма начисленных баллов по квизу (только в payload для игрока по сокету). */
  myTotalScore?: number;
  /** Суммы баллов по сабквизам (для плитки «Мой квиз»). */
  mySubQuizScores?: Record<string, number>;
  quizProgress: {
    subQuizId: string;
    questionFlowMode?: "manual" | "auto";
    index: number;
    total: number;
    orderedQuestionIds?: string[];
  } | null;
  activeQuestions?: ActiveQuestion[];
  activeQuestion: ActiveQuestion | null;
  activeFeedbackForm?: ActiveFeedbackForm | null;
  /** Ответил ли игрок по текущей активной форме обратной связи (только в payload игрока). */
  feedbackSubmitted?: boolean;
};
