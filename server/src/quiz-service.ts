import {
  applyQuestionResultManualDisplay,
  collectTagCloudQuizReferenceAliases,
  computeTemperatureWeightedAverage,
  normalizeFactProjectorOrientation,
  expandTagCloudSubmitLines,
  findSpeakerSessionName,
  formatNetworkingGuestIdentity,
  formatTagCloudReferenceAnswer,
  groupDebateSeriesQuestionIds,
  normalizeSpeakerQuestionSessions,
  normalizeTagComparable,
  parseStoredTagAnswersJson,
  resolveDebateSeriesResultTitle,
  resolveMultiMaxAnswers,
  sanitizeOptionColor,
  sanitizeTagCloudManualByQuestionId,
  sumDebateSeriesOptionStats,
  type PublicViewState,
  type TagCloudManualByQuestionId,
  prunePublicViewForRoomContent,
  publicViewRoomPruneChanged,
} from "@meyouquize/shared";
import { geoPollEntryLabel, resolveGeoPollEntry } from "./geo-poll-service.js";
import {
  Prisma,
  QuestionType,
  QuestionFlowMode,
  QuizStatus,
  RankingKind,
  RankingProjectorMetric,
  ScoringMode,
} from "@prisma/client";
import { prisma } from "./prisma.js";
import {
  acquireDashboardComputeLock,
  getCachedDashboardResultsJson,
  invalidateDashboardResultsCache,
  releaseDashboardComputeLock,
  setCachedDashboardResultsJson,
  sleepMs,
} from "./dashboard-results-cache.js";
import { attachAnswersToQuestions, groupAnswersByQuestionId } from "./dashboard-results-build.js";
import { env } from "./env.js";
import {
  getCachedSubmitQuestion,
  invalidateSubmitQuestionCacheForQuiz,
  setCachedSubmitQuestion,
  type SubmitQuestionRow,
} from "./submit-question-cache.js";
import { getActiveFeedbackFormPublic, getFeedbackResultsForReport } from "./feedback-service.js";
import {
  cleanupUnusedQuestionMedia,
  collectQuestionMediaUrlsForQuiz,
  collectQuizMediaUrls,
} from "./media-cleanup.js";
import {
  getStoredPublicView,
  publicViewJsonToState,
  saveStoredPublicView,
} from "./socket/public-view-store.js";
import { parseSelectedIds, randomSlug, randomToken } from "./utils.js";
import {
  buildTagCloudReferenceTags,
  evaluateAnswer,
  evaluateRankingAnswer,
  evaluateTagCloudSubmission,
  parseTagCloudTierPoints,
  resolveTagCloudScoringContext,
} from "./scoring.js";
import { containsProfanity } from "./profanity.js";
import { getReactionSessionPublic } from "./reactions-service.js";

type QuestionWithOptions = Prisma.QuestionGetPayload<{ include: { options: true } }>;

/** Postgres INTEGER (INT4) max; поле Answer.responseMs не вмещает больше. */
const RESPONSE_MS_INT4_MAX = 2_147_483_647;

/** Мс от активации вопроса до ответа; ограничено вместимостью INT4 в БД. */
export function computeResponseMs(nowMs: number, activatedAt: Date | null | undefined): number {
  const activatedAtMs = activatedAt?.getTime() ?? nowMs;
  return Math.min(Math.max(0, nowMs - activatedAtMs), RESPONSE_MS_INT4_MAX);
}

function normalizeTag(value: string) {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function parseTagAnswers(raw: string, comparable: boolean) {
  const tags = parseStoredTagAnswersJson(raw);
  if (!comparable) return tags.map(normalizeTag).filter(Boolean);
  return tags;
}

/** Сабквиз: порядок по времени включения (старые раньше в списке). */
function sortActiveQuestionsByActivation<T extends { activatedAt: Date | null; order: number }>(
  questions: T[],
): T[] {
  return [...questions].sort((a, b) => {
    const aTs = a.activatedAt?.getTime() ?? Number.POSITIVE_INFINITY;
    const bTs = b.activatedAt?.getTime() ?? Number.POSITIVE_INFINITY;
    if (aTs !== bTs) return aTs - bTs;
    return a.order - b.order;
  });
}

/** Голосования комнаты: последнее включённое — первым в очереди игрока (LIFO). */
function sortActiveRoomQuestionsByActivationLifo<
  T extends { activatedAt: Date | null; order: number },
>(questions: T[]): T[] {
  return [...questions].sort((a, b) => {
    const aTs = a.activatedAt?.getTime() ?? 0;
    const bTs = b.activatedAt?.getTime() ?? 0;
    if (bTs !== aTs) return bTs - aTs;
    return a.order - b.order;
  });
}

/** Текущий вопрос квиза в сабквизе — с последним `activatedAt` (не самый старый активный). */
function pickPrimaryActiveSubQuizQuestion<
  T extends { subQuizId: string | null; isActive: boolean; activatedAt: Date | null },
>(questions: T[]): T | undefined {
  const activeInSubQuizzes = questions.filter((q) => q.isActive && q.subQuizId != null);
  if (activeInSubQuizzes.length === 0) return undefined;
  return [...activeInSubQuizzes].sort((a, b) => {
    const aTs = a.activatedAt?.getTime() ?? 0;
    const bTs = b.activatedAt?.getTime() ?? 0;
    if (bTs !== aTs) return bTs - aTs;
    return 0;
  })[0];
}

function isStoredAnswerValidForQuestion(
  question: {
    type: QuestionType;
    options: Array<{ id: string }>;
    geoPollDictionary?: string | null;
  },
  rawSelectedOptionIds: string,
): boolean {
  const geoDictionary = question.geoPollDictionary?.trim() || null;
  if (geoDictionary) {
    // Geo keys are `city:<id>` / `country:XX` — do not run tag-cloud normalizeTag (it strips `:`).
    const tags = parseSelectedIds(rawSelectedOptionIds);
    if (tags.length !== 1) return false;
    return resolveGeoPollEntry(geoDictionary, tags[0]!) != null;
  }
  if (question.type === QuestionType.TAG_CLOUD) {
    return parseTagAnswers(rawSelectedOptionIds, false).length > 0;
  }
  const selected = parseSelectedIds(rawSelectedOptionIds);
  if (selected.length < 1) return false;
  const allowed = new Set(question.options.map((o) => o.id));
  if (question.type === QuestionType.TEMPERATURE || question.type === QuestionType.FACT) {
    return selected.length === 1 && allowed.has(selected[0]!);
  }
  if (question.type === QuestionType.RANKING) {
    if (selected.length !== question.options.length) return false;
    if (new Set(selected).size !== selected.length) return false;
  }
  return selected.every((id) => allowed.has(id));
}

/** Лимит тегов в ответе дашборда — снижает CPU/память при больших облаках. */
const TAG_CLOUD_TAGS_DASHBOARD_CAP = 500;
/** Макс. число «первых верных» в payload дашборда на вопрос (клиент режет по настройке экрана). */
const DASHBOARD_FIRST_CORRECT_CAP = 20;

/** Строка вопроса для дашборда: только поля, нужные mapPerQuestion. */
type QuestionDashboardRowBase = Prisma.QuestionGetPayload<{
  select: {
    id: true;
    text: true;
    subQuizId: true;
    type: true;
    projectorShowFirstCorrect: true;
    projectorFirstCorrectWinnersCount: true;
    rankingPointsByRank: true;
    rankingProjectorMetric: true;
    rankingKind: true;
    imageUrl: true;
    temperatureSubtitle: true;
    factProjectorOrientation: true;
    debateBaselineQuestionId: true;
    projectorDebateLayout: true;
    debateSeriesId: true;
    debateRoundIndex: true;
    debateSeriesResultTitle: true;
    geoPollDictionary: true;
    options: {
      select: {
        id: true;
        text: true;
        isCorrect: true;
        sortOrder: true;
        imageUrl: true;
        weight: true;
        color: true;
      };
    };
  };
}>;

type QuestionDashboardRow = QuestionDashboardRowBase & {
  answers: Array<{ selectedOptionIds: string }>;
};

export type QuestionReplaceInput = {
  id?: string;
  text: string;
  type: "single" | "multi" | "tag_cloud" | "ranking" | "temperature" | "fact";
  points: number;
  maxAnswers?: number;
  scoringMode?: "poll" | "quiz";
  /** Показывать победителей на проекторе для этого вопроса (вместе с глобальной настройкой комнаты). */
  projectorShowFirstCorrect?: boolean;
  projectorFirstCorrectWinnersCount?: number;
  /** Для ranking: баллы за совпадение на каждой позиции; null/undefined — только полный ответ даёт `points`. */
  rankingPointsByRank?: number[] | null;
  /** Для ranking: метрика на проекторе */
  rankingProjectorMetric?: "avg_rank" | "avg_score" | "total_score";
  /** RANKING: квиз (эталон) или жюри (без верного ответа) */
  rankingKind?: "quiz" | "jury";
  /** Для RANKING: кастомная подсказка игроку; null/undefined = текст по умолчанию. */
  rankingPlayerHint?: string | null;
  /** Для TAG_CLOUD: подсказка игроку; null/пусто — не показывать. */
  tagCloudPlayerHint?: string | null;
  /** Для TEMPERATURE: подзаголовок на проекторе над шкалой. */
  temperatureSubtitle?: string | null;
  /** Для FACT: ориентация шкалы на проекторе. */
  factProjectorOrientation?: "vertical" | "horizontal" | null;
  /** Для дебатов: id baseline-опроса «до». */
  debateBaselineQuestionId?: string | null;
  /** Side-by-side layout на проекторе для дебатов (от 2 вариантов). */
  projectorDebateLayout?: boolean;
  /** Серия многораундовых дебатов. */
  debateSeriesId?: string | null;
  /** Индекс раунда в серии (0-based). */
  debateRoundIndex?: number | null;
  /** Заголовок накопительного итога серии. */
  debateSeriesResultTitle?: string | null;
  /** Geo poll: id словаря автодополнения. */
  geoPollDictionary?: string | null;
  /** Только UI админки: корзина «отработанные». */
  adminDone?: boolean;
  imageUrl?: string;
  options: Array<{
    text: string;
    isCorrect: boolean;
    imageUrl?: string;
    weight?: number;
    color?: string | null;
  }>;
};

function normalizeStoredImageUrl(value: string | undefined | null): string | null {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed || null;
}

function parseRankingTiersJson(value: unknown): number[] | null {
  if (value == null) return null;
  if (!Array.isArray(value)) return null;
  const out: number[] = [];
  for (const x of value) {
    if (typeof x !== "number" || !Number.isFinite(x)) return null;
    const t = Math.trunc(x);
    if (t < 0 || t > 10_000) return null;
    out.push(t);
  }
  return out.length > 0 ? out : null;
}

function rankingMetricToPrisma(
  m: QuestionReplaceInput["rankingProjectorMetric"] | undefined,
): RankingProjectorMetric {
  switch (m) {
    case "avg_score":
      return RankingProjectorMetric.AVG_SCORE;
    case "total_score":
      return RankingProjectorMetric.TOTAL_SCORE;
    case "avg_rank":
    default:
      return RankingProjectorMetric.AVG_RANK;
  }
}

function rankingMetricToApi(m: RankingProjectorMetric): "avg_rank" | "avg_score" | "total_score" {
  switch (m) {
    case RankingProjectorMetric.AVG_SCORE:
      return "avg_score";
    case RankingProjectorMetric.TOTAL_SCORE:
      return "total_score";
    case RankingProjectorMetric.AVG_RANK:
    default:
      return "avg_rank";
  }
}

function rankingKindToPrisma(k: QuestionReplaceInput["rankingKind"] | undefined): RankingKind {
  return k === "jury" ? RankingKind.JURY : RankingKind.QUIZ;
}

function rankingKindToApi(k: RankingKind): "quiz" | "jury" {
  return k === RankingKind.JURY ? "jury" : "quiz";
}

function rankingExpectedIdsFromQuestion(
  options: Array<{ id: string }>,
  rankingKind: RankingKind,
  rankingPointsByRank: unknown,
): string[] {
  const fallback = options.map((o) => o.id);
  if (rankingKind !== RankingKind.QUIZ) return fallback;
  const n = options.length;
  const places = parseRankingTiersJson(rankingPointsByRank);
  if (places == null || places.length !== n) return fallback;
  const out = new Array<string>(n);
  const seen = new Set<number>();
  for (let i = 0; i < n; i += 1) {
    const p = places[i]!;
    if (p < 1 || p > n || seen.has(p)) return fallback;
    seen.add(p);
    out[p - 1] = options[i]!.id;
  }
  if (out.some((x) => !x)) return fallback;
  return out as string[];
}

export type SubQuizReplaceInput = {
  id?: string;
  title: string;
  questionFlowMode?: "manual" | "auto";
  sortOrder?: number;
  questions: QuestionReplaceInput[];
};

export type RoomContentReplaceInput = {
  subQuizzes: SubQuizReplaceInput[];
  standaloneQuestions: QuestionReplaceInput[];
};

function inputTypeToPrisma(t: QuestionReplaceInput["type"]): QuestionType {
  switch (t) {
    case "single":
      return QuestionType.SINGLE;
    case "multi":
      return QuestionType.MULTI;
    case "tag_cloud":
      return QuestionType.TAG_CLOUD;
    case "ranking":
      return QuestionType.RANKING;
    case "temperature":
      return QuestionType.TEMPERATURE;
    case "fact":
      return QuestionType.FACT;
    default: {
      const _exhaustive: never = t;
      return _exhaustive;
    }
  }
}

function prismaTypeToApi(
  t: QuestionType,
): "single" | "multi" | "tag_cloud" | "ranking" | "temperature" | "fact" {
  switch (t) {
    case QuestionType.SINGLE:
      return "single";
    case QuestionType.MULTI:
      return "multi";
    case QuestionType.TAG_CLOUD:
      return "tag_cloud";
    case QuestionType.RANKING:
      return "ranking";
    case QuestionType.TEMPERATURE:
      return "temperature";
    case QuestionType.FACT:
      return "fact";
    default: {
      const _exhaustive: never = t;
      return _exhaustive;
    }
  }
}

function pointsForReplaceQuestion(q: QuestionReplaceInput): number {
  return Math.max(1, Math.min(10_000, Math.trunc(q.points) || 1));
}

function maxAnswersForReplaceQuestion(q: QuestionReplaceInput): number {
  if (q.type === "tag_cloud") return q.maxAnswers ?? 3;
  if (q.type === "multi") {
    const optionCount = Math.max(1, q.options.length);
    // 1 = без лимита (legacy и явный «все варианты»; схема maxAnswers ≤ 5).
    const raw = Math.trunc(q.maxAnswers ?? 0) || 0;
    if (raw <= 1 || raw >= optionCount) return 1;
    return Math.min(5, optionCount, raw);
  }
  if (q.type === "ranking") return q.options.length;
  if (q.type === "temperature" || q.type === "fact") return 1;
  return 1;
}

function optionsCreateRows(questionId: string, options: QuestionReplaceInput["options"]) {
  return options.map((o, idx) => ({
    questionId,
    text: o.text,
    isCorrect: o.isCorrect,
    sortOrder: idx,
    imageUrl: normalizeStoredImageUrl(o.imageUrl),
    weight: o.weight ?? null,
    color: sanitizeOptionColor(o.color),
  }));
}

function toScoringMode(q: QuestionReplaceInput, subQuizId: string | null = null): ScoringMode {
  if (q.type === "temperature" || q.type === "fact") return ScoringMode.POLL;
  if (q.type === "tag_cloud") {
    if (subQuizId != null) return ScoringMode.QUIZ;
    return q.scoringMode === "quiz" ? ScoringMode.QUIZ : ScoringMode.POLL;
  }
  return q.scoringMode === "poll" ? ScoringMode.POLL : ScoringMode.QUIZ;
}

function optionsForReplaceQuestion(
  q: QuestionReplaceInput,
  subQuizId: string | null,
): QuestionReplaceInput["options"] {
  if (q.type !== "tag_cloud") return q.options;
  if (toScoringMode(q, subQuizId) !== ScoringMode.QUIZ) return q.options;
  return q.options
    .filter((o) => o.text.trim())
    .map((o) => ({ text: o.text.trim(), isCorrect: true, imageUrl: undefined }));
}

function rankingQuestionCreateData(q: QuestionReplaceInput) {
  if (q.type !== "ranking") return {};
  const tiers =
    q.rankingPointsByRank != null && q.rankingPointsByRank.length === q.options.length
      ? q.rankingPointsByRank
      : null;
  return {
    rankingPointsByRank: tiers === null ? Prisma.DbNull : tiers,
    rankingProjectorMetric: rankingMetricToPrisma(q.rankingProjectorMetric),
    rankingKind: rankingKindToPrisma(q.rankingKind),
    rankingPlayerHint:
      q.rankingPlayerHint != null && q.rankingPlayerHint.trim() !== ""
        ? q.rankingPlayerHint.trim()
        : null,
  };
}

function temperatureQuestionCreateData(q: QuestionReplaceInput) {
  if (q.type !== "temperature") return {};
  return {
    temperatureSubtitle:
      q.temperatureSubtitle != null && q.temperatureSubtitle.trim() !== ""
        ? q.temperatureSubtitle.trim()
        : null,
  };
}

function factQuestionCreateData(q: QuestionReplaceInput) {
  if (q.type !== "fact") return { factProjectorOrientation: null };
  return {
    factProjectorOrientation: normalizeFactProjectorOrientation(q.factProjectorOrientation),
  };
}

function singlePollDebateQuestionData(q: QuestionReplaceInput) {
  if (q.type !== "single" && q.type !== "multi") return {};
  const baselineId =
    q.debateBaselineQuestionId != null && q.debateBaselineQuestionId.trim() !== ""
      ? q.debateBaselineQuestionId.trim()
      : null;
  const geoDictionary =
    q.geoPollDictionary != null && q.geoPollDictionary.trim() !== ""
      ? q.geoPollDictionary.trim()
      : null;
  return {
    debateBaselineQuestionId: baselineId,
    projectorDebateLayout: q.projectorDebateLayout ?? false,
    debateSeriesId:
      q.debateSeriesId != null && q.debateSeriesId.trim() !== "" ? q.debateSeriesId.trim() : null,
    debateRoundIndex:
      q.debateRoundIndex != null && Number.isFinite(q.debateRoundIndex)
        ? Math.max(0, Math.min(99, Math.trunc(q.debateRoundIndex)))
        : null,
    debateSeriesResultTitle:
      q.debateSeriesResultTitle != null && q.debateSeriesResultTitle.trim() !== ""
        ? q.debateSeriesResultTitle.trim().slice(0, 200)
        : null,
    geoPollDictionary: geoDictionary,
  };
}

function tagCloudPlayerHintData(q: QuestionReplaceInput) {
  if (q.type !== "tag_cloud") return {};
  return {
    tagCloudPlayerHint:
      q.tagCloudPlayerHint != null && q.tagCloudPlayerHint.trim() !== ""
        ? q.tagCloudPlayerHint.trim()
        : null,
  };
}

/** Баллы за каждый эталонный тег (массив parallel options); поле `points` — за полный набор верных ответов. */
function tagCloudQuestionCreateData(q: QuestionReplaceInput) {
  if (q.type !== "tag_cloud" || q.scoringMode !== "quiz") return {};
  const tiers =
    q.rankingPointsByRank != null && q.rankingPointsByRank.length === q.options.length
      ? q.rankingPointsByRank.map((p) => Math.max(0, Math.min(10_000, Math.trunc(p))))
      : null;
  return {
    rankingPointsByRank: tiers === null ? Prisma.DbNull : tiers,
  };
}

export async function createQuiz(input: {
  title: string;
  questions: Array<{
    text: string;
    type: "single" | "multi" | "tag_cloud" | "ranking" | "temperature" | "fact";
    points: number;
    maxAnswers?: number;
    options: Array<{ text: string; isCorrect: boolean }>;
  }>;
}) {
  const quiz = await prisma.quiz.create({
    data: {
      title: input.title,
      slug: randomSlug(),
      accessToken: randomToken(),
      status: QuizStatus.DRAFT,
    },
  });
  const sub = await prisma.subQuiz.create({
    data: {
      quizId: quiz.id,
      title: "Квиз 1",
      sortOrder: 0,
    },
  });
  for (let index = 0; index < input.questions.length; index += 1) {
    const q = input.questions[index] as QuestionReplaceInput;
    const mode = q.type === "tag_cloud" ? ScoringMode.POLL : ScoringMode.QUIZ;
    const createdQ = await prisma.question.create({
      data: {
        quizId: quiz.id,
        subQuizId: sub.id,
        text: q.text,
        type: inputTypeToPrisma(q.type),
        order: index,
        points: pointsForReplaceQuestion(q),
        maxAnswers: maxAnswersForReplaceQuestion(q),
        scoringMode: mode,
        imageUrl: normalizeStoredImageUrl(q.imageUrl),
      },
    });
    if (q.type !== "tag_cloud") {
      await prisma.option.createMany({
        data: optionsCreateRows(createdQ.id, q.options),
      });
    }
  }
  return prisma.quiz.findUnique({
    where: { id: quiz.id },
    include: {
      subQuizzes: true,
      questions: {
        include: { options: { orderBy: { sortOrder: "asc" } } },
        orderBy: { order: "asc" },
      },
    },
  });
}

export async function createRoom(input: { eventName: string; title: string }) {
  const titleKey = input.title.trim().toLowerCase();
  const allRooms = await prisma.quiz.findMany({ select: { title: true } });
  const hasDuplicateTitle = allRooms.some((room) => room.title.trim().toLowerCase() === titleKey);
  if (hasDuplicateTitle) throw new Error("Room title already exists");
  return prisma.quiz.create({
    data: {
      title: input.title,
      slug: input.eventName,
      accessToken: randomToken(),
      status: QuizStatus.DRAFT,
    },
  });
}

export async function listRooms() {
  return prisma.quiz.findMany({
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      createdAt: true,
      _count: { select: { questions: true, participants: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function deleteRoomByEventName(eventName: string): Promise<boolean> {
  const room = await prisma.quiz.findUnique({
    where: { slug: eventName },
    select: { id: true },
  });
  if (!room) return false;
  const mediaUrls = await collectQuizMediaUrls(room.id);
  await prisma.quiz.delete({ where: { id: room.id } });
  await cleanupUnusedQuestionMedia(mediaUrls);
  invalidateSubmitQuestionCacheForQuiz(room.id);
  await invalidateDashboardResultsCache(room.id);
  return true;
}

const roomInclude = {
  subQuizzes: { orderBy: { sortOrder: "asc" as const } },
  questions: {
    include: { options: { orderBy: { sortOrder: "asc" as const } } },
    orderBy: { order: "asc" as const },
  },
} satisfies Prisma.QuizInclude;

export async function patchTagCloudManualByQuestionId(
  eventName: string,
  manual: TagCloudManualByQuestionId,
) {
  const room = await prisma.quiz.findUnique({ where: { slug: eventName }, select: { id: true } });
  if (!room) throw new Error("Room not found");
  const prev = await getStoredPublicView(room.id);
  const tagCloudManualByQuestionId = sanitizeTagCloudManualByQuestionId(manual);
  if (Object.keys(tagCloudManualByQuestionId).length === 0) {
    throw new Error("tagCloudManualByQuestionId is empty");
  }
  await saveStoredPublicView(room.id, {
    ...prev,
    tagCloudManualByQuestionId,
  });
  return room.id;
}

export async function getRoomByEventName(eventName: string) {
  return prisma.quiz.findUnique({
    where: { slug: eventName },
    include: roomInclude,
  });
}

/** Подпись участника (рандомайзер / турнирная таблица): ФИО · должность · компания. */
const PARTICIPANT_DISPLAY_LABEL_MAX = 240;

function participantDisplayLabel(row: {
  fullName?: string | null;
  nickname?: string | null;
  jobTitle?: string | null;
  company?: string | null;
}): string {
  return formatNetworkingGuestIdentity({
    fullName: row.fullName,
    nickname: row.nickname,
    jobTitle: row.jobTitle,
    company: row.company,
  }).slice(0, PARTICIPANT_DISPLAY_LABEL_MAX);
}

export async function listParticipantNicknamesByEventName(eventName: string): Promise<string[]> {
  const room = await prisma.quiz.findUnique({
    where: { slug: eventName },
    select: { id: true },
  });
  if (!room) return [];
  const participants = await prisma.participant.findMany({
    where: { quizId: room.id },
    select: { nickname: true, fullName: true, jobTitle: true, company: true },
    orderBy: { createdAt: "asc" },
  });
  const deduped: string[] = [];
  for (const row of participants) {
    const label = participantDisplayLabel(row);
    if (!label) continue;
    if (!deduped.includes(label)) deduped.push(label);
  }
  return deduped;
}

export async function updateSubQuizTitle(eventName: string, subQuizId: string, title: string) {
  const room = await prisma.quiz.findUnique({ where: { slug: eventName }, select: { id: true } });
  if (!room) throw new Error("Room not found");
  const subQuiz = await prisma.subQuiz.findFirst({
    where: { id: subQuizId, quizId: room.id },
    select: { id: true },
  });
  if (!subQuiz) throw new Error("SubQuiz not found");
  await prisma.subQuiz.update({
    where: { id: subQuizId },
    data: { title: title.trim() },
  });
  return room.id;
}

export async function updateRoomTitle(eventName: string, title: string) {
  const room = await prisma.quiz.findUnique({ where: { slug: eventName } });
  if (!room) throw new Error("Room not found");
  const normalizedTitle = title.trim();
  const titleKey = normalizedTitle.toLowerCase();
  const allRooms = await prisma.quiz.findMany({
    where: { NOT: { id: room.id } },
    select: { title: true },
  });
  if (titleKey) {
    const hasDuplicateTitle = allRooms.some((item) => item.title.trim().toLowerCase() === titleKey);
    if (hasDuplicateTitle) throw new Error("Room title already exists");
  }
  return prisma.quiz.update({
    where: { id: room.id },
    data: { title: normalizedTitle },
  });
}

export async function replaceRoomContent(eventName: string, content: RoomContentReplaceInput) {
  const room = await prisma.quiz.findUnique({ where: { slug: eventName } });
  if (!room) throw new Error("Room not found");
  const roomId = room.id;
  const mediaUrlsBeforeReplace = await collectQuestionMediaUrlsForQuiz(roomId);
  await prisma.$transaction(async (tx) => {
    const existingSubQuizzes = await tx.subQuiz.findMany({
      where: { quizId: roomId },
      select: { id: true },
    });
    const existingSubQuizIds = new Set(existingSubQuizzes.map((sq) => sq.id));
    const existingQuestions = await tx.question.findMany({
      where: { quizId: roomId },
      select: { id: true },
    });
    const existingQuestionIds = new Set(existingQuestions.map((q) => q.id));
    const keptSubQuizIds = new Set<string>();
    const keptQuestionIds = new Set<string>();

    async function upsertQuestion(
      q: QuestionReplaceInput,
      subQuizId: string | null,
      order: number,
    ) {
      async function syncOptionsForQuestion(
        questionId: string,
        options: QuestionReplaceInput["options"],
      ) {
        const existing = await tx.option.findMany({
          where: { questionId },
          orderBy: { sortOrder: "asc" },
          select: { id: true },
        });
        const keepCount = Math.min(existing.length, options.length);
        for (let idx = 0; idx < keepCount; idx += 1) {
          const opt = options[idx]!;
          const existingId = existing[idx]!.id;
          await tx.option.update({
            where: { id: existingId },
            data: {
              text: opt.text,
              isCorrect: opt.isCorrect,
              sortOrder: idx,
              imageUrl: normalizeStoredImageUrl(opt.imageUrl),
              weight: opt.weight ?? null,
              color: sanitizeOptionColor(opt.color),
            },
          });
        }
        if (options.length > existing.length) {
          await tx.option.createMany({
            data: options.slice(existing.length).map((opt, relIdx) => ({
              questionId,
              text: opt.text,
              isCorrect: opt.isCorrect,
              sortOrder: existing.length + relIdx,
              imageUrl: normalizeStoredImageUrl(opt.imageUrl),
              weight: opt.weight ?? null,
              color: sanitizeOptionColor(opt.color),
            })),
          });
        } else if (existing.length > options.length) {
          const deleteIds = existing.slice(options.length).map((o) => o.id);
          await tx.option.deleteMany({ where: { id: { in: deleteIds } } });
        }
      }

      const mode = toScoringMode(q, subQuizId);
      const optionsToSync = optionsForReplaceQuestion(q, subQuizId);
      const questionData = {
        quizId: roomId,
        subQuizId,
        text: q.text,
        type: inputTypeToPrisma(q.type),
        order,
        points: pointsForReplaceQuestion(q),
        maxAnswers: maxAnswersForReplaceQuestion(q),
        scoringMode: mode,
        imageUrl: normalizeStoredImageUrl(q.imageUrl),
        projectorShowFirstCorrect: q.projectorShowFirstCorrect ?? true,
        projectorFirstCorrectWinnersCount: Math.max(
          1,
          Math.min(20, Math.trunc(q.projectorFirstCorrectWinnersCount ?? 1)),
        ),
        adminDone: q.adminDone ?? false,
        ...rankingQuestionCreateData(q),
        ...tagCloudPlayerHintData(q),
        ...temperatureQuestionCreateData(q),
        ...factQuestionCreateData(q),
        ...tagCloudQuestionCreateData(q),
        ...singlePollDebateQuestionData(q),
      };
      let targetQuestionId: string;
      if (q.id && existingQuestionIds.has(q.id)) {
        await tx.question.update({
          where: { id: q.id },
          data: questionData,
        });
        targetQuestionId = q.id;
      } else {
        const createdQ = await tx.question.create({ data: questionData });
        targetQuestionId = createdQ.id;
      }
      keptQuestionIds.add(targetQuestionId);
      await syncOptionsForQuestion(targetQuestionId, optionsToSync);
      if (q.type === "tag_cloud" && subQuizId != null && mode === ScoringMode.QUIZ) {
        await tx.option.updateMany({
          where: { questionId: targetQuestionId },
          data: { isCorrect: true },
        });
      }
    }

    const subRows: { id: string; sortOrder: number }[] = [];
    let sortBase = 0;
    for (const sq of content.subQuizzes) {
      const nextSortOrder = sq.sortOrder ?? sortBase;
      let subQuizId: string;
      if (sq.id && existingSubQuizIds.has(sq.id)) {
        const updatedSq = await tx.subQuiz.update({
          where: { id: sq.id },
          data: {
            title: sq.title,
            questionFlowMode:
              sq.questionFlowMode === "auto" ? QuestionFlowMode.AUTO : QuestionFlowMode.MANUAL,
            sortOrder: nextSortOrder,
          },
        });
        subQuizId = updatedSq.id;
        subRows.push({ id: updatedSq.id, sortOrder: updatedSq.sortOrder });
      } else {
        const createdSq = await tx.subQuiz.create({
          data: {
            quizId: roomId,
            title: sq.title,
            questionFlowMode:
              sq.questionFlowMode === "auto" ? QuestionFlowMode.AUTO : QuestionFlowMode.MANUAL,
            sortOrder: nextSortOrder,
          },
        });
        subQuizId = createdSq.id;
        subRows.push({ id: createdSq.id, sortOrder: createdSq.sortOrder });
      }
      keptSubQuizIds.add(subQuizId);
      sortBase += 1;
      for (let i = 0; i < sq.questions.length; i += 1) {
        await upsertQuestion(sq.questions[i]!, subQuizId, i);
      }
    }
    for (let i = 0; i < content.standaloneQuestions.length; i += 1) {
      await upsertQuestion(content.standaloneQuestions[i]!, null, i);
    }
    await tx.question.deleteMany({
      where: {
        quizId: roomId,
        id: { notIn: Array.from(keptQuestionIds) },
      },
    });
    await tx.subQuiz.deleteMany({
      where: {
        quizId: roomId,
        id: { notIn: Array.from(keptSubQuizIds) },
      },
    });
  });

  try {
    await cleanupUnusedQuestionMedia(mediaUrlsBeforeReplace);
  } catch (error) {
    console.warn("[media-cleanup] failed after replaceRoomContent", {
      quizId: roomId,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  const [subQuizzes, questions, roomRow] = await Promise.all([
    prisma.subQuiz.findMany({ where: { quizId: roomId }, select: { id: true } }),
    prisma.question.findMany({
      where: { quizId: roomId },
      select: { id: true, debateSeriesId: true },
    }),
    prisma.quiz.findUnique({ where: { id: roomId }, select: { publicView: true } }),
  ]);
  const storedView = publicViewJsonToState(roomRow?.publicView ?? null);
  const prunedView = prunePublicViewForRoomContent(
    storedView,
    new Set(subQuizzes.map((sq) => sq.id)),
    new Set(questions.map((q) => q.id)),
    new Set(
      questions.map((q) => q.debateSeriesId?.trim()).filter((id): id is string => Boolean(id)),
    ),
  );
  if (publicViewRoomPruneChanged(storedView, prunedView)) {
    await saveStoredPublicView(roomId, prunedView);
  }

  await invalidateDashboardResultsCache(roomId);

  return getRoomByEventName(eventName);
}

export async function patchQuestionProjectorSettings(
  eventName: string,
  questionId: string,
  patch: {
    projectorShowFirstCorrect?: boolean;
    projectorFirstCorrectWinnersCount?: number;
    rankingProjectorMetric?: "avg_rank" | "avg_score" | "total_score";
  },
): Promise<string> {
  const room = await prisma.quiz.findUnique({ where: { slug: eventName }, select: { id: true } });
  if (!room) throw new Error("Room not found");
  const question = await prisma.question.findFirst({
    where: { id: questionId, quizId: room.id },
    select: { id: true, type: true },
  });
  if (!question) throw new Error("Question not found");

  const data: {
    projectorShowFirstCorrect?: boolean;
    projectorFirstCorrectWinnersCount?: number;
    rankingProjectorMetric?: RankingProjectorMetric;
  } = {};
  if (typeof patch.projectorShowFirstCorrect === "boolean") {
    data.projectorShowFirstCorrect = patch.projectorShowFirstCorrect;
  }
  if (typeof patch.projectorFirstCorrectWinnersCount === "number") {
    data.projectorFirstCorrectWinnersCount = Math.max(
      1,
      Math.min(20, Math.trunc(patch.projectorFirstCorrectWinnersCount)),
    );
  }
  if (patch.rankingProjectorMetric !== undefined) {
    if (question.type !== QuestionType.RANKING) {
      throw new Error("Метрика проектора задаётся только для вопроса с ранжированием");
    }
    data.rankingProjectorMetric = rankingMetricToPrisma(patch.rankingProjectorMetric);
  }
  if (Object.keys(data).length === 0) return room.id;

  await prisma.question.update({
    where: { id: questionId },
    data,
  });
  return room.id;
}

export async function patchQuestionAdminDone(
  eventName: string,
  questionId: string,
  adminDone: boolean,
): Promise<string> {
  const room = await prisma.quiz.findUnique({ where: { slug: eventName }, select: { id: true } });
  if (!room) throw new Error("Room not found");
  const question = await prisma.question.findFirst({
    where: { id: questionId, quizId: room.id },
    select: { id: true },
  });
  if (!question) throw new Error("Question not found");

  await prisma.question.update({
    where: { id: questionId },
    data: { adminDone },
  });
  return room.id;
}

/** @deprecated use replaceRoomContent */
export async function replaceQuizQuestions(
  eventName: string,
  questions: Array<{
    text: string;
    type: "single" | "multi" | "tag_cloud" | "ranking" | "temperature" | "fact";
    points: number;
    maxAnswers?: number;
    options: Array<{ text: string; isCorrect: boolean }>;
  }>,
) {
  return replaceRoomContent(eventName, {
    subQuizzes: [{ title: "Квиз 1", sortOrder: 0, questions }],
    standaloneQuestions: [],
  });
}

export type QuizProgressPayload = {
  subQuizId: string;
  questionFlowMode: "manual" | "auto";
  index: number;
  total: number;
  /** Порядок вопросов сабквиза (как в админке) — для счётчика «Вопрос N / M» у игрока. */
  orderedQuestionIds: string[];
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
  optionStats: Array<{
    optionId: string;
    /** Image-only варианты / ручные override могут прийти без текста. */
    text?: string;
    imageUrl?: string;
    count: number;
    isCorrect: boolean;
    weight?: number;
    color?: string;
    avgRank?: number;
    avgScore?: number;
    totalScore?: number;
  }>;
};

export async function getQuizPublicState(quizId: string) {
  const quiz = await prisma.quiz.findUnique({
    where: { id: quizId },
    include: {
      questions: {
        include: { options: { orderBy: { sortOrder: "asc" } } },
        orderBy: { order: "asc" },
      },
    },
  });
  if (!quiz) return null;
  const subQuizzesForPlayer = await prisma.subQuiz.findMany({
    where: { quizId: quiz.id },
    orderBy: { sortOrder: "asc" },
    select: { id: true, title: true },
  });
  const allActiveQuestions = quiz.questions.filter((q) => q.isActive);
  const primarySubQuizQuestion = pickPrimaryActiveSubQuizQuestion(quiz.questions);
  const activeQuestions = primarySubQuizQuestion
    ? sortActiveQuestionsByActivation(
        allActiveQuestions.filter((q) => q.subQuizId === primarySubQuizQuestion.subQuizId),
      )
    : sortActiveRoomQuestionsByActivationLifo(
        allActiveQuestions.filter((q) => q.subQuizId == null),
      );
  const activeQuestion = primarySubQuizQuestion ?? activeQuestions[0];
  let quizProgress: QuizProgressPayload | null = null;
  const validDebateSeriesIds = new Set(
    quiz.questions.map((q) => q.debateSeriesId?.trim()).filter((id): id is string => Boolean(id)),
  );
  const view = prunePublicViewForRoomContent(
    publicViewJsonToState(quiz.publicView as Prisma.JsonValue | null),
    new Set(subQuizzesForPlayer.map((sq) => sq.id)),
    new Set(quiz.questions.map((q) => q.id)),
    validDebateSeriesIds,
  );
  const [playerVisibleQuestionResults, playerVisibleSeriesResults] = await Promise.all([
    getPlayerVisibleResultsForQuiz(quiz.id, view.playerVisibleResultQuestionIds ?? []),
    getPlayerVisibleDebateSeriesResultsForQuiz(
      quiz.id,
      view.playerVisibleDebateSeriesIds ?? [],
      view.tagCloudManualByQuestionId,
    ),
  ]);
  const playerVisibleResults = [...playerVisibleQuestionResults, ...playerVisibleSeriesResults];
  const activeFeedbackForm = await getActiveFeedbackFormPublic(quiz.id);
  let activeStepIndex: number | undefined;
  let activeStepTotal: number | undefined;
  if (activeQuestion?.subQuizId) {
    const [inSub, subQuiz] = await Promise.all([
      prisma.question.findMany({
        where: { subQuizId: activeQuestion.subQuizId },
        orderBy: { order: "asc" },
        select: { id: true },
      }),
      prisma.subQuiz.findUnique({
        where: { id: activeQuestion.subQuizId },
        select: { questionFlowMode: true, currentQuestionIndex: true },
      }),
    ]);
    const orderedQuestionIds = inSub.map((q) => q.id);
    const idx = orderedQuestionIds.indexOf(activeQuestion.id);
    if (idx >= 0) {
      const flowMode = subQuiz?.questionFlowMode === QuestionFlowMode.AUTO ? "auto" : "manual";
      const cursorIdx = subQuiz?.currentQuestionIndex ?? idx;
      const indexFromCursor =
        flowMode === "manual" &&
        cursorIdx >= 0 &&
        cursorIdx < orderedQuestionIds.length &&
        orderedQuestionIds[cursorIdx] === activeQuestion.id
          ? cursorIdx + 1
          : idx + 1;
      activeStepIndex = indexFromCursor;
      activeStepTotal = inSub.length;
      quizProgress = {
        subQuizId: activeQuestion.subQuizId,
        questionFlowMode: flowMode,
        index: indexFromCursor,
        total: inSub.length,
        orderedQuestionIds,
      };
    }
  }
  return {
    id: quiz.id,
    title: quiz.title,
    slug: quiz.slug,
    status: quiz.status,
    showEventTitleOnPlayer: view.showEventTitleOnPlayer,
    playerAutoJoinRandomNickname: view.playerAutoJoinRandomNickname,
    networkingEnabled: Boolean(view.networkingEnabled),
    networkingJoinFormMode: view.networkingJoinFormMode,
    networkingJoinFormFields: view.networkingJoinFormFields,
    networkingJoinFormCopy: view.networkingJoinFormCopy,
    networkingDefaultTab: view.networkingDefaultTab,
    playerBanners: view.playerBanners,
    activePlayerBannerId: view.activePlayerBannerId,
    speakerTileText: view.speakerTileText,
    speakerTileBackgroundColor: view.speakerTileBackgroundColor,
    speakerTileTextColor: view.speakerTileTextColor,
    speakerTileVisible: view.speakerTileVisible,
    programTileText: view.programTileText,
    programTileBackgroundColor: view.programTileBackgroundColor,
    programTileTextColor: view.programTileTextColor,
    programTileLinkUrl: view.programTileLinkUrl,
    programTileVisible: view.programTileVisible,
    photoWallBaseUrl: view.photoWallBaseUrl,
    photoWallImageCount: view.photoWallImageCount,
    photoWallImageExt: view.photoWallImageExt,
    photoWallTileVisible: view.photoWallTileVisible,
    videoWallHorizontalItems: view.videoWallHorizontalItems,
    videoWallHorizontalPosterUrl: view.videoWallHorizontalPosterUrl,
    videoWallVerticalItems: view.videoWallVerticalItems,
    videoWallVerticalPosterUrl: view.videoWallVerticalPosterUrl,
    videoWallProjectorShowHorizontal: view.videoWallProjectorShowHorizontal,
    videoWallProjectorShowVertical: view.videoWallProjectorShowVertical,
    videoWallProjectorMaxVideos: view.videoWallProjectorMaxVideos,
    videoWallProjectorActiveSeconds: view.videoWallProjectorActiveSeconds,
    videoWallProjectorFreezeSeconds: view.videoWallProjectorFreezeSeconds,
    videoWallTileVisible: view.videoWallTileVisible,
    videoWallTileCoverUrl: view.videoWallTileCoverUrl,
    playerQuizResultsTileVisible: view.playerQuizResultsTileVisible,
    playerQuizResultsTileText: view.playerQuizResultsTileText,
    playerQuizResultsTileBackgroundColor: view.playerQuizResultsTileBackgroundColor,
    playerQuizResultsTileTextColor: view.playerQuizResultsTileTextColor,
    playerQuizResultsSubQuizId: view.playerQuizResultsSubQuizId,
    playerQuizResultsSubQuizIds: view.playerQuizResultsSubQuizIds,
    playerSubQuizzes: subQuizzesForPlayer.map((sq) => ({
      id: sq.id,
      title: sq.title?.trim() ?? "",
    })),
    playerVoteOptionTextColor: view.playerVoteOptionTextColor,
    playerVoteProgressTrackColor: view.playerVoteProgressTrackColor,
    playerVoteProgressBarColor: view.playerVoteProgressBarColor,
    playerVisibleResults,
    playerTilesOrder: view.playerTilesOrder,
    playerTilesGridColumns: view.playerTilesGridColumns,
    brandPrimaryColor: view.brandPrimaryColor,
    brandAccentColor: view.brandAccentColor,
    brandSurfaceColor: view.brandSurfaceColor,
    brandTextColor: view.brandTextColor,
    brandFontFamily: view.brandFontFamily,
    brandFontUrl: view.brandFontUrl,
    brandFontUrls: view.brandFontUrls,
    brandLogoUrl: view.brandLogoUrl,
    brandPlayerBackgroundImageUrl: view.brandPlayerBackgroundImageUrl,
    brandPlayerBackgroundAnchor: view.brandPlayerBackgroundAnchor,
    brandProjectorBackgroundImageUrl: view.brandProjectorBackgroundImageUrl,
    brandProjectorBackgroundAnchor: view.brandProjectorBackgroundAnchor,
    brandBodyBackgroundColor: view.brandBodyBackgroundColor,
    networkingProfileBackgroundColor: view.networkingProfileBackgroundColor,
    networkingProfileTextColor: view.networkingProfileTextColor,
    networkingNavIconColor: view.networkingNavIconColor,
    reactionSession: await getReactionSessionPublic(quiz.id),
    quizProgress,
    activeQuestions: activeQuestions.map((q) => ({
      id: q.id,
      text: q.text,
      imageUrl: q.imageUrl ?? undefined,
      type: prismaTypeToApi(q.type),
      scoringMode: q.scoringMode === ScoringMode.POLL ? "poll" : "quiz",
      maxAnswers:
        q.type === QuestionType.MULTI
          ? resolveMultiMaxAnswers(q.maxAnswers, q.options.length)
          : q.maxAnswers,
      options: q.options.map((o) => ({
        id: o.id,
        text: o.text,
        imageUrl: o.imageUrl ?? undefined,
        color: sanitizeOptionColor(o.color) ?? undefined,
      })),
      isClosed: q.isClosed,
      rankingKind: q.type === QuestionType.RANKING ? rankingKindToApi(q.rankingKind) : undefined,
      rankingPlayerHint:
        q.type === QuestionType.RANKING ? (q.rankingPlayerHint ?? undefined) : undefined,
      tagCloudPlayerHint:
        q.type === QuestionType.TAG_CLOUD ? (q.tagCloudPlayerHint ?? undefined) : undefined,
      geoPollDictionary: q.geoPollDictionary?.trim() || undefined,
      projectorDebateLayout: q.projectorDebateLayout ?? false,
      debateSeriesId: q.debateSeriesId?.trim() || undefined,
      debateRoundIndex:
        q.debateRoundIndex != null && Number.isFinite(q.debateRoundIndex)
          ? Math.trunc(q.debateRoundIndex)
          : undefined,
      rankingPointsByRank:
        q.type === QuestionType.RANKING
          ? (() => {
              if (q.rankingKind !== RankingKind.JURY) return undefined;
              const n = q.options.length;
              const tiers = parseRankingTiersJson(q.rankingPointsByRank);
              return tiers != null && tiers.length === n ? tiers : undefined;
            })()
          : undefined,
    })),
    activeQuestion: activeQuestion
      ? {
          id: activeQuestion.id,
          text: activeQuestion.text,
          imageUrl: activeQuestion.imageUrl ?? undefined,
          type: prismaTypeToApi(activeQuestion.type),
          scoringMode: activeQuestion.scoringMode === ScoringMode.POLL ? "poll" : "quiz",
          maxAnswers:
            activeQuestion.type === QuestionType.MULTI
              ? resolveMultiMaxAnswers(activeQuestion.maxAnswers, activeQuestion.options.length)
              : activeQuestion.maxAnswers,
          options: activeQuestion.options.map((o) => ({
            id: o.id,
            text: o.text,
            imageUrl: o.imageUrl ?? undefined,
            color: sanitizeOptionColor(o.color) ?? undefined,
          })),
          isClosed: activeQuestion.isClosed,
          stepIndex: activeStepIndex,
          stepTotal: activeStepTotal,
          rankingKind:
            activeQuestion.type === QuestionType.RANKING
              ? rankingKindToApi(activeQuestion.rankingKind)
              : undefined,
          rankingPlayerHint:
            activeQuestion.type === QuestionType.RANKING
              ? (activeQuestion.rankingPlayerHint ?? undefined)
              : undefined,
          tagCloudPlayerHint:
            activeQuestion.type === QuestionType.TAG_CLOUD
              ? (activeQuestion.tagCloudPlayerHint ?? undefined)
              : undefined,
          geoPollDictionary: activeQuestion.geoPollDictionary?.trim() || undefined,
          projectorDebateLayout: activeQuestion.projectorDebateLayout ?? false,
          debateSeriesId: activeQuestion.debateSeriesId?.trim() || undefined,
          debateRoundIndex:
            activeQuestion.debateRoundIndex != null &&
            Number.isFinite(activeQuestion.debateRoundIndex)
              ? Math.trunc(activeQuestion.debateRoundIndex)
              : undefined,
          rankingPointsByRank:
            activeQuestion.type === QuestionType.RANKING
              ? (() => {
                  if (activeQuestion.rankingKind !== RankingKind.JURY) return undefined;
                  const n = activeQuestion.options.length;
                  const tiers = parseRankingTiersJson(activeQuestion.rankingPointsByRank);
                  return tiers != null && tiers.length === n ? tiers : undefined;
                })()
              : undefined,
        }
      : null,
    activeFeedbackForm,
  };
}

async function getPlayerVisibleResultsForQuiz(
  quizId: string,
  questionIds: string[],
): Promise<PlayerVisibleResultTile[]> {
  if (questionIds.length === 0) return [];
  const rows = (await prisma.question.findMany({
    where: {
      quizId,
      id: { in: questionIds },
      type: {
        in: [
          QuestionType.SINGLE,
          QuestionType.MULTI,
          QuestionType.RANKING,
          QuestionType.TEMPERATURE,
          QuestionType.FACT,
        ],
      },
    },
    select: {
      id: true,
      text: true,
      imageUrl: true,
      subQuizId: true,
      type: true,
      projectorShowFirstCorrect: true,
      projectorFirstCorrectWinnersCount: true,
      rankingPointsByRank: true,
      rankingProjectorMetric: true,
      rankingKind: true,
      temperatureSubtitle: true,
      factProjectorOrientation: true,
      geoPollDictionary: true,
      options: {
        select: {
          id: true,
          text: true,
          isCorrect: true,
          sortOrder: true,
          imageUrl: true,
          weight: true,
          color: true,
        },
      },
      answers: { select: { selectedOptionIds: true } },
    },
    orderBy: { order: "asc" },
  })) as QuestionDashboardRow[];
  const byId = new Map(mapPerQuestion(rows).map((item) => [item.questionId, item]));
  return questionIds
    .map((qid) => byId.get(qid))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .filter(
      (
        item,
      ): item is NonNullable<typeof item> & {
        type: "single" | "multi" | "ranking" | "temperature" | "fact";
      } => item.type !== "tag_cloud" && !item.geoPollDictionary,
    )
    .map((item) => ({
      questionId: item.questionId,
      text: item.text,
      imageUrl: item.imageUrl,
      type:
        item.type === "ranking"
          ? "ranking"
          : item.type === "temperature"
            ? "temperature"
            : item.type === "fact"
              ? "fact"
              : item.type,
      rankingProjectorMetric: item.type === "ranking" ? item.rankingProjectorMetric : undefined,
      temperatureValue: item.type === "temperature" ? item.temperatureValue : undefined,
      temperatureSubtitle: item.type === "temperature" ? item.temperatureSubtitle : undefined,
      factProjectorOrientation: item.type === "fact" ? item.factProjectorOrientation : undefined,
      optionStats: item.optionStats.map((row) => ({
        optionId: row.optionId,
        text: row.text,
        imageUrl: row.imageUrl,
        count: row.count,
        isCorrect: row.isCorrect,
        weight: row.weight,
        color: row.color,
        avgRank: row.avgRank,
        avgScore: row.avgScore,
        totalScore: row.totalScore,
      })),
    }));
}

/** Синтетический questionId плитки накопительного итога серии у игрока. */
export function playerVisibleDebateSeriesTileId(seriesId: string): string {
  return `debate_series:${seriesId.trim()}`;
}

async function getPlayerVisibleDebateSeriesResultsForQuiz(
  quizId: string,
  seriesIds: string[],
  tagCloudManualByQuestionId?: TagCloudManualByQuestionId,
): Promise<PlayerVisibleResultTile[]> {
  const orderedSeriesIds = seriesIds
    .map((id) => id.trim())
    .filter((id) => id.length > 0)
    .slice(0, 50);
  if (orderedSeriesIds.length === 0) return [];
  const rows = (await prisma.question.findMany({
    where: {
      quizId,
      debateSeriesId: { in: orderedSeriesIds },
      type: { in: [QuestionType.SINGLE, QuestionType.MULTI] },
    },
    select: {
      id: true,
      text: true,
      imageUrl: true,
      subQuizId: true,
      type: true,
      projectorShowFirstCorrect: true,
      projectorFirstCorrectWinnersCount: true,
      rankingPointsByRank: true,
      rankingProjectorMetric: true,
      rankingKind: true,
      temperatureSubtitle: true,
      debateBaselineQuestionId: true,
      projectorDebateLayout: true,
      debateSeriesId: true,
      debateRoundIndex: true,
      debateSeriesResultTitle: true,
      geoPollDictionary: true,
      options: {
        select: {
          id: true,
          text: true,
          isCorrect: true,
          sortOrder: true,
          imageUrl: true,
          weight: true,
          color: true,
        },
      },
      answers: { select: { selectedOptionIds: true } },
    },
    orderBy: [{ debateRoundIndex: "asc" }, { order: "asc" }],
  })) as QuestionDashboardRow[];
  const mapped = mapPerQuestion(rows).filter((item) => !item.geoPollDictionary);
  const byQuestionId = new Map(mapped.map((item) => [item.questionId, item]));
  const grouped = groupDebateSeriesQuestionIds(
    mapped.map((item) => ({
      questionId: item.questionId,
      debateSeriesId: item.debateSeriesId,
      debateRoundIndex: item.debateRoundIndex,
    })),
  );
  return orderedSeriesIds
    .map((seriesId) => {
      const roundIds = grouped.get(seriesId);
      if (!roundIds || roundIds.length === 0) return null;
      const rounds = roundIds
        .map((qid) => byQuestionId.get(qid))
        .filter((item): item is NonNullable<typeof item> => Boolean(item));
      if (rounds.length === 0) return null;
      const summed = sumDebateSeriesOptionStats(
        rounds.map((round) => {
          const displayed = applyQuestionResultManualDisplay(
            round,
            tagCloudManualByQuestionId ?? {},
          );
          return displayed.optionStats.map((row) => ({
            optionId: row.optionId,
            text: row.text,
            count: row.count,
            imageUrl: row.imageUrl,
            color: row.color,
            isCorrect: row.isCorrect,
          }));
        }),
      );
      if (summed.length === 0) return null;
      const title = resolveDebateSeriesResultTitle(
        rounds.map((r) => r.debateSeriesResultTitle).find((t) => t?.trim()) ??
          rounds[0]?.debateSeriesResultTitle,
      );
      return {
        questionId: playerVisibleDebateSeriesTileId(seriesId),
        text: title,
        type: "single" as const,
        optionStats: summed.map((row) => ({
          optionId: row.optionId,
          text: row.text,
          imageUrl: row.imageUrl,
          count: row.count,
          isCorrect: Boolean(row.isCorrect),
          color: row.color,
        })),
      };
    })
    .filter((tile): tile is NonNullable<typeof tile> => Boolean(tile));
}

function mapPerQuestion(questions: QuestionDashboardRow[]) {
  return questions.map((q) => {
    const sortedOpts = [...q.options].sort((a, b) => a.sortOrder - b.sortOrder);
    const isQuizTagCloud = q.type === QuestionType.TAG_CLOUD && q.subQuizId != null;
    let tagCloud: Array<{ text: string; count: number }> = [];
    if (q.type === QuestionType.TAG_CLOUD) {
      tagCloud = Object.entries(
        q.answers.reduce<Record<string, number>>((acc, answer) => {
          const tags = parseTagAnswers(answer.selectedOptionIds, false);
          tags.forEach((tag) => {
            const key = normalizeTagComparable(tag);
            if (!key) return;
            acc[key] = (acc[key] ?? 0) + 1;
          });
          return acc;
        }, {}),
      )
        .map(([text, count]) => ({ text, count }))
        .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text, "ru"))
        .slice(0, TAG_CLOUD_TAGS_DASHBOARD_CAP);
    }

    let optionStats: Array<{
      optionId: string;
      text: string;
      imageUrl?: string;
      count: number;
      isCorrect: boolean;
      weight?: number;
      color?: string;
      avgRank?: number;
      avgScore?: number;
      totalScore?: number;
      lat?: number;
      lon?: number;
    }>;
    let temperatureValue: number | null | undefined;
    let voterCount = q.answers.length;

    if (q.type === QuestionType.RANKING) {
      const n = sortedOpts.length;
      const expectedIds = rankingExpectedIdsFromQuestion(
        sortedOpts,
        q.rankingKind,
        q.rankingPointsByRank,
      );
      const isJury = q.rankingKind === RankingKind.JURY;
      const tiers = parseRankingTiersJson(q.rankingPointsByRank);
      const useTiers = isJury && tiers != null && tiers.length === n;

      const sumsRank: Record<string, number> = {};
      const sumsAvgScore: Record<string, number> = {};
      const sumsTotalScore: Record<string, number> = {};
      sortedOpts.forEach((o) => {
        sumsRank[o.id] = 0;
        sumsAvgScore[o.id] = 0;
        sumsTotalScore[o.id] = 0;
      });
      let answerCount = 0;
      for (const a of q.answers) {
        const ranked = parseSelectedIds(a.selectedOptionIds);
        if (ranked.length !== n) continue;
        answerCount += 1;
        ranked.forEach((id, idx) => {
          if (id in sumsRank) sumsRank[id] += idx + 1;
        });
        if (useTiers) {
          for (let i = 0; i < n; i++) {
            const id = ranked[i]!;
            const counts = isJury ? true : ranked[i] === expectedIds[i];
            if (counts && id in sumsAvgScore) {
              const pts = tiers![i] ?? 0;
              sumsAvgScore[id] += pts;
              sumsTotalScore[id] += pts;
            }
          }
        } else if (!isJury) {
          for (let i = 0; i < n; i++) {
            const id = ranked[i]!;
            if (ranked[i] === expectedIds[i] && id in sumsAvgScore) {
              sumsAvgScore[id] += 1;
              sumsTotalScore[id] += 1;
            }
          }
        }
      }
      voterCount = answerCount;
      optionStats = sortedOpts.map((o) => ({
        optionId: o.id,
        text: o.text,
        imageUrl: o.imageUrl ?? undefined,
        count: answerCount,
        isCorrect: o.isCorrect,
        color: sanitizeOptionColor(o.color) ?? undefined,
        avgRank: answerCount > 0 ? sumsRank[o.id]! / answerCount : 0,
        avgScore:
          answerCount > 0 && (useTiers || !isJury) ? sumsAvgScore[o.id]! / answerCount : undefined,
        totalScore: useTiers || !isJury ? sumsTotalScore[o.id]! : undefined,
      }));
    } else if (q.type === QuestionType.TEMPERATURE) {
      const optionCounts: Record<string, number> = {};
      sortedOpts.forEach((o) => {
        optionCounts[o.id] = 0;
      });
      q.answers.forEach((a) => {
        const selected = parseSelectedIds(a.selectedOptionIds);
        selected.forEach((id) => {
          if (id in optionCounts) optionCounts[id] += 1;
        });
      });
      optionStats = sortedOpts.map((o) => ({
        optionId: o.id,
        text: o.text,
        imageUrl: o.imageUrl ?? undefined,
        count: optionCounts[o.id] ?? 0,
        isCorrect: false,
        weight: o.weight ?? 0,
        color: sanitizeOptionColor(o.color) ?? undefined,
      }));
      temperatureValue = computeTemperatureWeightedAverage(
        optionStats.map((row) => ({ count: row.count, weight: row.weight ?? 0 })),
      );
    } else if (q.geoPollDictionary?.trim()) {
      const geoDictionary = q.geoPollDictionary.trim();
      const counts: Record<string, number> = {};
      q.answers.forEach((a) => {
        parseSelectedIds(a.selectedOptionIds).forEach((tag) => {
          const resolved = resolveGeoPollEntry(geoDictionary, tag);
          if (!resolved) return;
          counts[resolved.key] = (counts[resolved.key] ?? 0) + 1;
        });
      });
      optionStats = Object.entries(counts)
        .map(([key, count]) => {
          const resolved = resolveGeoPollEntry(geoDictionary, key);
          return {
            optionId: key,
            text: resolved?.label ?? geoPollEntryLabel(geoDictionary, key),
            count,
            isCorrect: false,
            lat: resolved?.lat,
            lon: resolved?.lon,
          };
        })
        .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text, "ru"));
    } else {
      const optionCounts: Record<string, number> = {};
      sortedOpts.forEach((o) => {
        optionCounts[o.id] = 0;
      });
      if (q.type !== QuestionType.TAG_CLOUD) {
        q.answers.forEach((a) => {
          const selected = parseSelectedIds(a.selectedOptionIds);
          selected.forEach((id) => {
            if (id in optionCounts) optionCounts[id] += 1;
          });
        });
      }
      optionStats = sortedOpts.map((o) => ({
        optionId: o.id,
        text: o.text,
        imageUrl: o.imageUrl ?? undefined,
        count: optionCounts[o.id] ?? 0,
        isCorrect: isQuizTagCloud ? Boolean(o.text.trim()) : o.isCorrect,
        color: sanitizeOptionColor(o.color) ?? undefined,
      }));
    }

    const tagCloudReferenceAliases =
      isQuizTagCloud && sortedOpts.length > 0
        ? collectTagCloudQuizReferenceAliases(sortedOpts.map((o) => ({ text: o.text })))
        : undefined;

    return {
      questionId: q.id,
      text: q.text,
      imageUrl: q.imageUrl ?? undefined,
      subQuizId: q.subQuizId,
      projectorShowFirstCorrect: q.projectorShowFirstCorrect,
      projectorFirstCorrectWinnersCount: q.projectorFirstCorrectWinnersCount,
      type: prismaTypeToApi(q.type),
      rankingProjectorMetric:
        q.type === QuestionType.RANKING ? rankingMetricToApi(q.rankingProjectorMetric) : undefined,
      rankingKind: q.type === QuestionType.RANKING ? rankingKindToApi(q.rankingKind) : undefined,
      temperatureSubtitle:
        q.type === QuestionType.TEMPERATURE && q.temperatureSubtitle?.trim()
          ? q.temperatureSubtitle.trim()
          : undefined,
      ...(q.type === QuestionType.FACT
        ? {
            factProjectorOrientation: normalizeFactProjectorOrientation(q.factProjectorOrientation),
          }
        : {}),
      debateBaselineQuestionId: q.debateBaselineQuestionId ?? undefined,
      projectorDebateLayout: q.projectorDebateLayout ?? false,
      debateSeriesId: q.debateSeriesId?.trim() || undefined,
      debateRoundIndex:
        q.debateRoundIndex != null && Number.isFinite(q.debateRoundIndex)
          ? Math.trunc(q.debateRoundIndex)
          : undefined,
      debateSeriesResultTitle: q.debateSeriesResultTitle?.trim() || undefined,
      geoPollDictionary: q.geoPollDictionary?.trim() || undefined,
      optionStats,
      tagCloud,
      answerCount: voterCount,
      ...(temperatureValue !== undefined ? { temperatureValue } : {}),
      ...(tagCloudReferenceAliases ? { tagCloudReferenceAliases } : {}),
      firstCorrectNicknames: [] as string[],
    };
  });
}

async function firstCorrectNicknamesForStandaloneQuestions(
  quizId: string,
): Promise<Map<string, string[]>> {
  const answers = await prisma.answer.findMany({
    where: {
      quizId,
      isCorrect: true,
      question: {
        subQuizId: null,
        type: {
          in: [
            QuestionType.SINGLE,
            QuestionType.MULTI,
            QuestionType.TAG_CLOUD,
            QuestionType.RANKING,
          ],
        },
      },
    },
    select: {
      questionId: true,
      submittedAt: true,
      participant: { select: { nickname: true } },
    },
    orderBy: { submittedAt: "asc" },
  });
  const map = new Map<string, string[]>();
  for (const a of answers) {
    const list = map.get(a.questionId) ?? [];
    if (list.length >= DASHBOARD_FIRST_CORRECT_CAP) continue;
    list.push(a.participant.nickname);
    map.set(a.questionId, list);
  }
  return map;
}

/** Один запрос вместо N× getLeaderboardForSubQuiz. */
async function aggregateLeaderboardsBySubQuizForQuiz(
  quizId: string,
  subQuizzes: Array<{ id: string; title: string }>,
): Promise<
  Array<{
    subQuizId: string;
    title: string;
    rows: Array<{
      participantId: string;
      nickname: string;
      score: number;
      totalResponseMs: number;
    }>;
  }>
> {
  if (subQuizzes.length === 0) return [];
  const rows = await prisma.$queryRaw<
    Array<{
      subQuizId: string;
      participantId: string;
      nickname: string;
      fullName: string | null;
      jobTitle: string | null;
      company: string | null;
      score: bigint;
      totalResponseMs: bigint;
    }>
  >(Prisma.sql`
    SELECT q."subQuizId" AS "subQuizId",
           a."participantId" AS "participantId",
           MAX(p.nickname) AS nickname,
           MAX(p."fullName") AS "fullName",
           MAX(p."jobTitle") AS "jobTitle",
           MAX(p.company) AS company,
           SUM(a."scoreAwarded")::bigint AS score,
           SUM(a."responseMs")::bigint AS "totalResponseMs"
    FROM "Answer" a
    INNER JOIN "Question" q ON q.id = a."questionId"
    INNER JOIN "Participant" p ON p.id = a."participantId"
    WHERE a."quizId" = ${quizId}
      AND q."subQuizId" IS NOT NULL
    GROUP BY q."subQuizId", a."participantId"
  `);

  const bySub = new Map<
    string,
    Array<{ participantId: string; nickname: string; score: number; totalResponseMs: number }>
  >();
  for (const r of rows) {
    const list = bySub.get(r.subQuizId);
    const row = {
      participantId: r.participantId,
      nickname: participantDisplayLabel(r),
      score: Number(r.score),
      totalResponseMs: Number(r.totalResponseMs),
    };
    if (list) list.push(row);
    else bySub.set(r.subQuizId, [row]);
  }
  return subQuizzes.map((sq) => {
    const subRows = bySub.get(sq.id) ?? [];
    subRows.sort(
      (a, b) =>
        b.score - a.score ||
        a.totalResponseMs - b.totalResponseMs ||
        a.nickname.localeCompare(b.nickname, "ru"),
    );
    return { subQuizId: sq.id, title: sq.title, rows: subRows };
  });
}

export type SubQuizDetailedResults = {
  subQuizId: string;
  title: string;
  quizId: string;
  questions: Array<{
    questionId: string;
    text: string;
    order: number;
    points: number;
    scoringMode: "poll" | "quiz";
    type: "single" | "multi" | "tag_cloud" | "ranking" | "temperature" | "fact";
    isActive: boolean;
  }>;
  rows: Array<{
    participantId: string;
    nickname: string;
    scoresByQuestionId: Record<string, number | null>;
    totalScore: number;
    totalResponseMs: number;
  }>;
};

/** Детальные баллы по вопросам сабквиза (по quizId, без поиска комнаты по slug). */
export async function getSubQuizDetailedResultsForQuiz(
  quizId: string,
  subQuizId: string,
): Promise<SubQuizDetailedResults | null> {
  const subQuiz = await prisma.subQuiz.findFirst({
    where: { id: subQuizId, quizId },
    select: { id: true, title: true, quizId: true },
  });
  if (!subQuiz) return null;

  const questions = await prisma.question.findMany({
    where: { subQuizId },
    orderBy: { order: "asc" },
    select: {
      id: true,
      text: true,
      order: true,
      points: true,
      scoringMode: true,
      type: true,
      isActive: true,
    },
  });

  const participants = await prisma.participant.findMany({
    where: {
      quizId: subQuiz.quizId,
      answers: { some: { question: { subQuizId } } },
    },
    include: {
      answers: {
        where: { question: { subQuizId } },
        select: { questionId: true, scoreAwarded: true, responseMs: true },
      },
    },
  });

  const questionIds = questions.map((q) => q.id);
  const rows = participants
    .map((p) => {
      const scoresByQuestionId: Record<string, number | null> = {};
      for (const qid of questionIds) {
        const ans = p.answers.find((a) => a.questionId === qid);
        scoresByQuestionId[qid] = ans !== undefined ? ans.scoreAwarded : null;
      }
      const totalScore = p.answers.reduce((sum, a) => sum + a.scoreAwarded, 0);
      const totalResponseMs = p.answers.reduce((sum, a) => sum + a.responseMs, 0);
      return {
        participantId: p.id,
        nickname: participantDisplayLabel(p),
        scoresByQuestionId,
        totalScore,
        totalResponseMs,
      };
    })
    .sort(
      (a, b) =>
        b.totalScore - a.totalScore ||
        a.totalResponseMs - b.totalResponseMs ||
        a.nickname.localeCompare(b.nickname, "ru"),
    );

  return {
    subQuizId: subQuiz.id,
    title: subQuiz.title,
    quizId: subQuiz.quizId,
    questions: questions.map((q) => ({
      questionId: q.id,
      text: q.text,
      order: q.order,
      points: q.points,
      scoringMode: q.scoringMode === ScoringMode.POLL ? "poll" : "quiz",
      type: prismaTypeToApi(q.type),
      isActive: q.isActive,
    })),
    rows,
  };
}

function filterSubQuizDetailedForReportQuestions(
  detailed: SubQuizDetailedResults,
  allowedQuestionIds: Set<string>,
): SubQuizDetailedResults | null {
  const questions = detailed.questions.filter((q) => allowedQuestionIds.has(q.questionId));
  if (questions.length === 0) return null;
  const qids = questions.map((q) => q.questionId);
  const rows = detailed.rows
    .map((row) => {
      const scoresByQuestionId: Record<string, number | null> = {};
      for (const qid of qids) {
        scoresByQuestionId[qid] = row.scoresByQuestionId[qid] ?? null;
      }
      const totalScore = qids.reduce((sum, qid) => {
        const v = scoresByQuestionId[qid];
        return sum + (v === null || v === undefined ? 0 : v);
      }, 0);
      return {
        participantId: row.participantId,
        nickname: row.nickname,
        scoresByQuestionId,
        totalScore,
        totalResponseMs: row.totalResponseMs,
      };
    })
    .sort(
      (a, b) =>
        b.totalScore - a.totalScore ||
        a.totalResponseMs - b.totalResponseMs ||
        a.nickname.localeCompare(b.nickname, "ru"),
    );

  return {
    ...detailed,
    questions: questions.map((q) => ({ ...q, isActive: false })),
    rows,
  };
}

/** Детальные баллы по вопросам сабквиза (для админской страницы результатов). */
export async function getSubQuizDetailedResults(
  eventName: string,
  subQuizId: string,
): Promise<SubQuizDetailedResults | null> {
  const room = await prisma.quiz.findUnique({
    where: { slug: eventName },
    select: { id: true },
  });
  if (!room) return null;
  return getSubQuizDetailedResultsForQuiz(room.id, subQuizId);
}

export type DashboardResults = {
  perQuestion: ReturnType<typeof mapPerQuestion>;
  leaderboard: Array<{
    participantId: string;
    nickname: string;
    score: number;
    totalResponseMs: number;
  }>;
  leaderboardsBySubQuiz: Array<{
    subQuizId: string;
    title: string;
    rows: Array<{
      participantId: string;
      nickname: string;
      score: number;
      totalResponseMs: number;
    }>;
  }>;
};

export async function getDashboardResults(quizId: string): Promise<DashboardResults> {
  if (env.dashboardResultsCacheMs > 0 && env.redisUrl) {
    const cachedJson = await getCachedDashboardResultsJson(quizId);
    if (cachedJson) {
      try {
        return JSON.parse(cachedJson) as DashboardResults;
      } catch {
        await invalidateDashboardResultsCache(quizId);
      }
    }

    const locked = await acquireDashboardComputeLock(quizId);
    if (!locked) {
      await sleepMs(50);
      const retryJson = await getCachedDashboardResultsJson(quizId);
      if (retryJson) {
        try {
          return JSON.parse(retryJson) as DashboardResults;
        } catch {
          await invalidateDashboardResultsCache(quizId);
        }
      }
    }

    try {
      const freshJson = await getCachedDashboardResultsJson(quizId);
      if (freshJson) {
        try {
          return JSON.parse(freshJson) as DashboardResults;
        } catch {
          await invalidateDashboardResultsCache(quizId);
        }
      }
      const results = await computeDashboardResults(quizId);
      await setCachedDashboardResultsJson(quizId, JSON.stringify(results));
      return results;
    } finally {
      if (locked) {
        await releaseDashboardComputeLock(quizId);
      }
    }
  }

  return computeDashboardResults(quizId);
}

async function computeDashboardResults(quizId: string): Promise<DashboardResults> {
  const questionSelect = {
    id: true,
    text: true,
    subQuizId: true,
    type: true,
    projectorShowFirstCorrect: true,
    projectorFirstCorrectWinnersCount: true,
    rankingPointsByRank: true,
    rankingProjectorMetric: true,
    rankingKind: true,
    imageUrl: true,
    temperatureSubtitle: true,
    factProjectorOrientation: true,
    debateBaselineQuestionId: true,
    projectorDebateLayout: true,
    debateSeriesId: true,
    debateRoundIndex: true,
    debateSeriesResultTitle: true,
    geoPollDictionary: true,
    options: {
      select: {
        id: true,
        text: true,
        isCorrect: true,
        sortOrder: true,
        imageUrl: true,
        weight: true,
        color: true,
      },
    },
  } as const;

  const [questions, subQuizzes, answerRows] = await Promise.all([
    prisma.question.findMany({
      where: { quizId },
      select: questionSelect,
      orderBy: { order: "asc" },
    }),
    prisma.subQuiz.findMany({
      where: { quizId },
      orderBy: { sortOrder: "asc" },
      select: { id: true, title: true },
    }),
    prisma.answer.findMany({
      where: { quizId },
      select: { questionId: true, selectedOptionIds: true },
    }),
  ]);
  const answersByQuestion = groupAnswersByQuestionId(answerRows);
  const questionsWithAnswers = attachAnswersToQuestions(
    questions,
    answersByQuestion,
  ) as QuestionDashboardRow[];
  const leaderboardsBySubQuiz = await aggregateLeaderboardsBySubQuizForQuiz(quizId, subQuizzes);
  const leaderboard = leaderboardsBySubQuiz[0]?.rows ?? [];
  const firstCorrectMap = await firstCorrectNicknamesForStandaloneQuestions(quizId);
  const perQuestion = mapPerQuestion(questionsWithAnswers).map((row) => {
    const nicks = row.subQuizId == null ? (firstCorrectMap.get(row.questionId) ?? []) : [];
    return { ...row, firstCorrectNicknames: nicks };
  });
  return {
    perQuestion,
    leaderboard,
    leaderboardsBySubQuiz,
  };
}

/** Совместимость: таблица вопросов + лидерборд первого квиза */
export async function getResults(quizId: string) {
  const dash = await getDashboardResults(quizId);
  return { perQuestion: dash.perQuestion, leaderboard: dash.leaderboard };
}

export async function getParticipantAnswersMap(quizId: string, participantId: string) {
  const answers = await prisma.answer.findMany({
    where: { quizId, participantId },
    select: {
      questionId: true,
      selectedOptionIds: true,
      question: {
        select: {
          type: true,
          geoPollDictionary: true,
          options: { select: { id: true } },
        },
      },
    },
  });
  return answers.reduce<Record<string, string[]>>((acc, answer) => {
    if (!isStoredAnswerValidForQuestion(answer.question, answer.selectedOptionIds)) {
      return acc;
    }
    const geoDictionary = answer.question.geoPollDictionary?.trim() || null;
    if (geoDictionary) {
      acc[answer.questionId] = parseSelectedIds(answer.selectedOptionIds).map((key) =>
        geoPollEntryLabel(geoDictionary, key),
      );
      return acc;
    }
    acc[answer.questionId] = parseSelectedIds(answer.selectedOptionIds);
    return acc;
  }, {});
}

/** Сумма начисленных баллов участника по всему квизу (для экрана игрока). */
export async function getParticipantTotalScoreForQuiz(
  quizId: string,
  participantId: string,
): Promise<number> {
  const agg = await prisma.answer.aggregate({
    where: { quizId, participantId },
    _sum: { scoreAwarded: true },
  });
  return Number(agg._sum.scoreAwarded ?? 0);
}

/** Суммы баллов участника по каждому сабквизу (для плитки «Мой квиз»). */
export async function getParticipantScoresBySubQuiz(
  quizId: string,
  participantId: string,
): Promise<Record<string, number>> {
  const rows = await prisma.answer.findMany({
    where: { quizId, participantId, question: { subQuizId: { not: null } } },
    select: { scoreAwarded: true, question: { select: { subQuizId: true } } },
  });
  const out: Record<string, number> = {};
  for (const row of rows) {
    const subQuizId = row.question.subQuizId;
    if (!subQuizId) continue;
    out[subQuizId] = (out[subQuizId] ?? 0) + (row.scoreAwarded ?? 0);
  }
  return out;
}

/** Суммы баллов по сабквизам для всех участников квиза (рассылка state:quiz). */
export async function getParticipantScoresBySubQuizForQuiz(
  quizId: string,
): Promise<Map<string, Record<string, number>>> {
  const rows = await prisma.answer.findMany({
    where: { quizId, question: { subQuizId: { not: null } } },
    select: {
      participantId: true,
      scoreAwarded: true,
      question: { select: { subQuizId: true } },
    },
  });
  const out = new Map<string, Record<string, number>>();
  for (const row of rows) {
    const subQuizId = row.question.subQuizId;
    if (!subQuizId) continue;
    const bucket = out.get(row.participantId) ?? {};
    bucket[subQuizId] = (bucket[subQuizId] ?? 0) + (row.scoreAwarded ?? 0);
    out.set(row.participantId, bucket);
  }
  return out;
}

/** Суммы баллов по участникам (один запрос на рассылку state:quiz). */
export async function getParticipantScoreTotalsByQuiz(
  quizId: string,
): Promise<Map<string, number>> {
  const rows = await prisma.answer.groupBy({
    by: ["participantId"],
    where: { quizId },
    _sum: { scoreAwarded: true },
  });
  return new Map(
    rows.map((row) => [row.participantId, Number(row._sum.scoreAwarded ?? 0)] as const),
  );
}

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

function formatOptionLabelsInOrder(
  ids: string[],
  options: Array<{ id: string; text: string }>,
): string {
  const labels = ids
    .map((id) => options.find((o) => o.id === id)?.text?.trim() || id)
    .filter(Boolean);
  return labels.length > 0 ? labels.join(", ") : "—";
}

function participantHasAnswerForQuestion(
  type: QuestionType,
  ans: { selectedOptionIds: string } | undefined,
): boolean {
  if (!ans) return false;
  if (
    type === QuestionType.SINGLE ||
    type === QuestionType.MULTI ||
    type === QuestionType.RANKING ||
    type === QuestionType.TEMPERATURE ||
    type === QuestionType.FACT
  ) {
    return parseSelectedIds(ans.selectedOptionIds).length > 0;
  }
  if (type === QuestionType.TAG_CLOUD) {
    return parseTagAnswers(ans.selectedOptionIds, false).length > 0;
  }
  return false;
}

/** Личный отчёт участника по вопросам сабквиза (для плитки «Мой квиз»). */
export async function getParticipantPersonalSubQuizReport(
  quizId: string,
  participantId: string,
  preferredSubQuizId: string | null | undefined,
): Promise<PlayerSubQuizReportPayload | null> {
  const trimmed = preferredSubQuizId?.trim();
  let sub =
    trimmed && trimmed.length > 0
      ? await prisma.subQuiz.findFirst({
          where: { id: trimmed, quizId },
          select: { id: true, title: true },
        })
      : null;
  if (!sub) {
    sub = await prisma.subQuiz.findFirst({
      where: { quizId },
      orderBy: { sortOrder: "asc" },
      select: { id: true, title: true },
    });
  }
  if (!sub) return null;

  const questions = await prisma.question.findMany({
    where: { subQuizId: sub.id },
    orderBy: { order: "asc" },
    include: {
      options: {
        orderBy: { sortOrder: "asc" },
        select: { id: true, text: true, isCorrect: true, imageUrl: true },
      },
    },
  });
  if (questions.length === 0) {
    const [lbChunk] = await aggregateLeaderboardsBySubQuizForQuiz(quizId, [
      { id: sub.id, title: sub.title.trim() || "Квиз" },
    ]);
    const sortedRows = lbChunk?.rows ?? [];
    const idx = sortedRows.findIndex((r) => r.participantId === participantId);
    return {
      subQuizId: sub.id,
      title: sub.title,
      totalScore: 0,
      questions: [],
      leaderboardPlace: idx >= 0 ? idx + 1 : null,
      leaderboardTotal: sortedRows.length,
    };
  }

  const answers = await prisma.answer.findMany({
    where: { quizId, participantId, questionId: { in: questions.map((q) => q.id) } },
    select: { questionId: true, selectedOptionIds: true, scoreAwarded: true },
  });
  const answerByQ = new Map(answers.map((a) => [a.questionId, a]));

  const rows: PlayerSubQuizReportQuestionRow[] = [];
  let totalScore = 0;

  for (const q of questions) {
    const opts = q.options.map((o) => ({ id: o.id, text: o.text }));
    const ans = answerByQ.get(q.id);
    if (!participantHasAnswerForQuestion(q.type, ans)) continue;

    const scoreAwarded = ans != null ? ans.scoreAwarded : null;
    if (typeof scoreAwarded === "number") totalScore += scoreAwarded;

    let userAnswerText = "Нет ответа";
    let correctAnswerText = "—";

    if (q.type === QuestionType.SINGLE || q.type === QuestionType.MULTI) {
      const sel = ans ? parseSelectedIds(ans.selectedOptionIds) : [];
      userAnswerText = sel.length > 0 ? formatOptionLabelsInOrder(sel, opts) : "Нет ответа";
      const corrIds = q.options.filter((o) => o.isCorrect).map((o) => o.id);
      correctAnswerText = corrIds.length > 0 ? formatOptionLabelsInOrder(corrIds, opts) : "—";
    } else if (q.type === QuestionType.TAG_CLOUD) {
      const tags = ans ? parseTagAnswers(ans.selectedOptionIds, false) : [];
      userAnswerText = tags.length > 0 ? tags.join(", ") : "Нет ответа";
      const refMode = resolveTagCloudScoringContext({
        isTagCloud: true,
        scoringModeQuiz: q.scoringMode === ScoringMode.QUIZ,
        inSubQuiz: q.subQuizId != null,
      }).scoringMode;
      correctAnswerText = formatTagCloudReferenceAnswer(
        q.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect })),
        refMode,
      );
    } else if (q.type === QuestionType.RANKING) {
      const ranked = ans ? parseSelectedIds(ans.selectedOptionIds) : [];
      userAnswerText = ranked.length > 0 ? formatOptionLabelsInOrder(ranked, opts) : "Нет ответа";
      if (q.rankingKind === RankingKind.JURY) {
        correctAnswerText = "Без эталона (жюри)";
      } else {
        const expected = rankingExpectedIdsFromQuestion(
          q.options,
          q.rankingKind,
          q.rankingPointsByRank,
        );
        correctAnswerText =
          expected.length > 0
            ? expected
                .map((id, i) => `${i + 1}. ${opts.find((o) => o.id === id)?.text ?? id}`)
                .join(" · ")
            : "—";
      }
    }

    rows.push({
      questionId: q.id,
      order: q.order,
      text: q.text,
      type: prismaTypeToApi(q.type),
      scoringMode: q.scoringMode === ScoringMode.POLL ? "poll" : "quiz",
      points: q.points,
      scoreAwarded,
      userAnswerText,
      correctAnswerText,
    });
  }

  const [lbChunk] = await aggregateLeaderboardsBySubQuizForQuiz(quizId, [
    { id: sub.id, title: sub.title.trim() || "Квиз" },
  ]);
  const sortedRows = lbChunk?.rows ?? [];
  const placeIdx = sortedRows.findIndex((r) => r.participantId === participantId);

  return {
    subQuizId: sub.id,
    title: sub.title,
    totalScore,
    questions: rows,
    leaderboardPlace: placeIdx >= 0 ? placeIdx + 1 : null,
    leaderboardTotal: sortedRows.length,
  };
}

export async function getQuizByAccess(slug: string, accessToken: string) {
  return prisma.quiz.findFirst({
    where: { slug, accessToken },
  });
}

export async function getQuizBySlug(slug: string) {
  return prisma.quiz.findUnique({
    where: { slug },
  });
}

export type PublicEventReport = {
  title: string;
  slug: string;
  generatedAt: string;
  branding: {
    brandPrimaryColor: string;
    brandAccentColor: string;
    brandSurfaceColor: string;
    brandTextColor: string;
    brandFontFamily: string;
    brandFontUrl: string;
    brandLogoUrl: string;
    brandProjectorBackgroundImageUrl: string;
    brandBodyBackgroundColor: string;
  };
  config: {
    reportTitle: string;
    reportModules: Array<
      | "event_header"
      | "participation_summary"
      | "quiz_results"
      | "vote_results"
      | "reactions_summary"
      | "feedback_summary"
      | "randomizer_summary"
      | "speaker_questions_summary"
      | "banners_summary"
    >;
    reportVoteQuestionIds: string[];
    reportQuizQuestionIds: string[];
    reportQuizSubQuizIds: string[];
    reportFeedbackFormIds: string[];
    reportSpeakerQuestionIds: string[];
    reportPublished: boolean;
  };
  summary: {
    participantsCount: number;
    questionsCount: number;
    subQuizzesCount: number;
    answersCount: number;
  };
  leaderboard: DashboardResults["leaderboard"];
  quizQuestions: Array<
    DashboardResults["perQuestion"][number] & {
      subQuizTitle?: string;
    }
  >;
  voteQuestions: Array<
    DashboardResults["perQuestion"][number] & {
      subQuizTitle?: string;
    }
  >;
  randomizer: {
    currentWinners: string[];
    history: Array<{ timestamp: string; winners: string[]; mode: "names" | "numbers" }>;
  };
  reactions: {
    overlayText: string;
    widgets: Array<{
      id: string;
      title: string;
      reactions: string[];
      reactionStats: Array<{ reaction: string; count: number }>;
    }>;
  };
  speakerQuestions: {
    enabled: boolean;
    total: number;
    onScreen: number;
    sessions: Array<{ id: string; name: string }>;
    items: Array<{
      id: string;
      sessionId: string | null;
      sessionName: string | null;
      speakerName: string;
      text: string;
      author: string;
      reactions: Array<{ reaction: string; count: number }>;
    }>;
  };
  feedback: {
    formId: string;
    title: string;
    responseCount: number;
    openFields: Array<{ id: string; label: string; placeholder: string }>;
    scaleStats: Array<{
      scaleId: string;
      label: string;
      options: string[];
      counts: number[];
      average: number | null;
      responseCount: number;
    }>;
    responses: Array<{
      nickname: string;
      scaleAnswers: Record<string, number | number[]>;
      openFieldAnswers: Record<string, string>;
      comment: string | null;
      submittedAt: string;
    }>;
  }[];
  /** Таблицы результатов по участникам (только для субквизов без флага скрытия в настройках отчёта). */
  subQuizParticipantTables: SubQuizDetailedResults[];
  banners: Array<{
    id: string;
    backgroundUrl: string;
    linkUrl: string;
    uniqueClicks: number;
  }>;
};

function buildReportRandomizerSubset(view: PublicViewState): {
  currentWinners: string[];
  history: PublicViewState["randomizerHistory"];
} {
  const allHistory = view.randomizerHistory;
  const allCurrent = view.randomizerCurrentWinners;
  const ids = view.reportRandomizerRunIds;
  if (!ids || ids.length === 0) {
    return { currentWinners: [...allCurrent], history: [...allHistory] };
  }
  const wantCurrent = ids.includes("current");
  const indexSet = new Set(
    ids
      .filter((id) => id.startsWith("history:"))
      .map((id) => Number.parseInt(id.slice("history:".length), 10))
      .filter((n) => Number.isFinite(n) && n >= 0 && n < allHistory.length),
  );
  const history = allHistory.filter((_, i) => indexSet.has(i));
  return { currentWinners: wantCurrent ? [...allCurrent] : [], history };
}

function buildReportBanners(view: PublicViewState): PublicEventReport["banners"] {
  const clicksById = new Map(
    view.playerBannerClickStats.map((row) => [row.bannerId, row.uniqueClicks] as const),
  );
  return view.playerBanners.map((banner) => ({
    id: banner.id,
    backgroundUrl: banner.backgroundUrl,
    linkUrl: banner.linkUrl,
    uniqueClicks: clicksById.get(banner.id) ?? 0,
  }));
}

export async function getPublicReportBySlug(slug: string): Promise<PublicEventReport | null> {
  const quiz = await prisma.quiz.findUnique({
    where: { slug },
    select: {
      id: true,
      title: true,
      slug: true,
      publicView: true,
    },
  });
  if (!quiz) return null;
  const view = publicViewJsonToState(quiz.publicView);
  if (!view.reportPublished) return null;

  const speakerSessionsNorm = normalizeSpeakerQuestionSessions({
    sessions: view.speakerQuestionSessions,
    activeSpeakerSessionId: view.activeSpeakerSessionId,
    speakers: view.speakerQuestionsSpeakers,
  });
  const speakerQuestionSelect = {
    id: true,
    sessionId: true,
    speakerName: true,
    text: true,
    participant: { select: { nickname: true } },
    reactions: { select: { reaction: true } },
  } as const;
  /** По каждой сессии отдельно — иначе newest-first take выкидывает ранние сессии. */
  const SPEAKER_REPORT_PER_SESSION = 100;

  const [
    dash,
    participantsCount,
    answersCount,
    speakerStats,
    speakerItemsRawNested,
    feedbackFormsRaw,
  ] = await Promise.all([
    getDashboardResults(quiz.id),
    prisma.participant.count({ where: { quizId: quiz.id } }),
    prisma.answer.count({ where: { quizId: quiz.id } }),
    prisma.speakerQuestion.groupBy({
      by: ["isOnScreen"],
      where: { quizId: quiz.id },
      _count: { _all: true },
    }),
    Promise.all([
      ...speakerSessionsNorm.sessions.map((session) =>
        prisma.speakerQuestion.findMany({
          where: { quizId: quiz.id, sessionId: session.id },
          orderBy: { createdAt: "desc" },
          take: SPEAKER_REPORT_PER_SESSION,
          select: speakerQuestionSelect,
        }),
      ),
      prisma.speakerQuestion.findMany({
        where: { quizId: quiz.id, sessionId: null },
        orderBy: { createdAt: "desc" },
        take: SPEAKER_REPORT_PER_SESSION,
        select: speakerQuestionSelect,
      }),
    ]),
    getFeedbackResultsForReport(quiz.id, view.reportFeedbackFormIds),
  ]);
  const speakerItemsRaw = speakerItemsRawNested.flat();

  const onScreen = speakerStats.find((row) => row.isOnScreen)?._count._all ?? 0;
  const total = speakerStats.reduce((sum, row) => sum + row._count._all, 0);
  const reactionSession = await getReactionSessionPublic(quiz.id);
  const latestReactionCounts =
    reactionSession?.counts ??
    reactionSession?.history[0]?.counts ??
    ({} as Record<string, number>);

  const voteQuestionIdSet = new Set(view.reportVoteQuestionIds);
  const quizQuestionIdSet = new Set(view.reportQuizQuestionIds);
  const quizSubQuizIdSet = new Set(view.reportQuizSubQuizIds);
  const subQuizTitleById = new Map(
    dash.leaderboardsBySubQuiz.map((row) => [row.subQuizId, row.title] as const),
  );
  const quizQuestions = dash.perQuestion.filter((row) => {
    if (row.subQuizId == null) return false;
    if (quizQuestionIdSet.size > 0) return quizQuestionIdSet.has(row.questionId);
    if (quizSubQuizIdSet.size === 0) return true;
    return quizSubQuizIdSet.has(row.subQuizId);
  });
  const voteQuestions = dash.perQuestion.filter((row) => {
    if (row.subQuizId != null) return false;
    if (voteQuestionIdSet.size === 0) return true;
    return voteQuestionIdSet.has(row.questionId);
  });
  const speakerItems = speakerItemsRaw.map((item) => {
    const reactionCountByValue = new Map<string, number>();
    for (const reaction of item.reactions) {
      reactionCountByValue.set(
        reaction.reaction,
        (reactionCountByValue.get(reaction.reaction) ?? 0) + 1,
      );
    }
    return {
      id: item.id,
      sessionId: item.sessionId ?? null,
      sessionName: findSpeakerSessionName(speakerSessionsNorm.sessions, item.sessionId),
      speakerName: item.speakerName,
      text: item.text,
      author: item.participant.nickname,
      reactions: Array.from(reactionCountByValue.entries()).map(([reaction, count]) => ({
        reaction,
        count,
      })),
    };
  });

  const hideParticipantTableSet = new Set(view.reportSubQuizHideParticipantTableIds);
  const quizQuestionIdsBySubQuiz = new Map<string, Set<string>>();
  for (const row of quizQuestions) {
    if (row.subQuizId == null) continue;
    let idSet = quizQuestionIdsBySubQuiz.get(row.subQuizId);
    if (!idSet) {
      idSet = new Set();
      quizQuestionIdsBySubQuiz.set(row.subQuizId, idSet);
    }
    idSet.add(row.questionId);
  }

  const orderedSubQuizIdsForTables = dash.leaderboardsBySubQuiz
    .map((row) => row.subQuizId)
    .filter((id) => {
      const set = quizQuestionIdsBySubQuiz.get(id);
      return Boolean(set && set.size > 0 && !hideParticipantTableSet.has(id));
    });

  const subQuizParticipantTablesRaw = await Promise.all(
    orderedSubQuizIdsForTables.map((sid) => getSubQuizDetailedResultsForQuiz(quiz.id, sid)),
  );
  const subQuizParticipantTables: SubQuizDetailedResults[] = [];
  for (let i = 0; i < orderedSubQuizIdsForTables.length; i++) {
    const sid = orderedSubQuizIdsForTables[i]!;
    const detailed = subQuizParticipantTablesRaw[i];
    if (!detailed) continue;
    const allowed = quizQuestionIdsBySubQuiz.get(sid);
    if (!allowed || allowed.size === 0) continue;
    const filtered = filterSubQuizDetailedForReportQuestions(detailed, allowed);
    if (filtered) subQuizParticipantTables.push(filtered);
  }

  const feedbackForms = feedbackFormsRaw;

  return {
    title: quiz.title,
    slug: quiz.slug,
    generatedAt: new Date().toISOString(),
    branding: {
      brandPrimaryColor: view.brandPrimaryColor,
      brandAccentColor: view.brandAccentColor,
      brandSurfaceColor: view.brandSurfaceColor,
      brandTextColor: view.brandTextColor,
      brandFontFamily: view.brandFontFamily,
      brandFontUrl: view.brandFontUrl,
      brandLogoUrl: view.brandLogoUrl,
      brandProjectorBackgroundImageUrl: view.brandProjectorBackgroundImageUrl,
      brandBodyBackgroundColor: view.brandBodyBackgroundColor,
    },
    config: {
      reportTitle: view.reportTitle,
      reportModules: view.reportModules,
      reportVoteQuestionIds: view.reportVoteQuestionIds,
      reportQuizQuestionIds: view.reportQuizQuestionIds,
      reportQuizSubQuizIds: view.reportQuizSubQuizIds,
      reportFeedbackFormIds: view.reportFeedbackFormIds,
      reportSpeakerQuestionIds: view.reportSpeakerQuestionIds,
      reportPublished: view.reportPublished,
    },
    summary: {
      participantsCount,
      questionsCount: dash.perQuestion.length,
      subQuizzesCount: dash.leaderboardsBySubQuiz.length,
      answersCount,
    },
    leaderboard: dash.leaderboard.slice(0, 200),
    quizQuestions: quizQuestions.slice(0, 500).map((row) => ({
      ...applyQuestionResultManualDisplay(row, view.tagCloudManualByQuestionId),
      subQuizTitle: row.subQuizId ? (subQuizTitleById.get(row.subQuizId) ?? undefined) : undefined,
    })),
    voteQuestions: voteQuestions.slice(0, 500).map((row) => ({
      ...applyQuestionResultManualDisplay(row, view.tagCloudManualByQuestionId),
      subQuizTitle: row.subQuizId ? (subQuizTitleById.get(row.subQuizId) ?? undefined) : undefined,
    })),
    randomizer: (() => {
      const r = buildReportRandomizerSubset(view);
      return { currentWinners: r.currentWinners, history: r.history };
    })(),
    reactions: {
      overlayText: view.reactionsOverlayText,
      widgets: (() => {
        const persistedStatsByWidget = new Map(
          view.reactionsWidgetStats.map((row) => [row.widgetId, row.counts] as const),
        );
        const normalizedOverlay = view.reactionsOverlayText.trim();
        const activeWidgetIndex = view.reactionsWidgets.findIndex(
          (widget) => widget.title.trim() === normalizedOverlay,
        );
        const widgetSet =
          view.reportReactionsWidgetIds.length > 0 ? new Set(view.reportReactionsWidgetIds) : null;
        return view.reactionsWidgets
          .map((widget, originalIndex) => ({ widget, originalIndex }))
          .filter(({ widget }) => widgetSet === null || widgetSet.has(widget.id))
          .map(({ widget, originalIndex }) => {
            const isActiveWidget =
              activeWidgetIndex >= 0
                ? originalIndex === activeWidgetIndex
                : view.reactionsWidgets.length === 1;
            return {
              ...widget,
              reactionStats: widget.reactions.map((reaction) => ({
                reaction,
                count: isActiveWidget
                  ? (latestReactionCounts[reaction] ??
                    persistedStatsByWidget.get(widget.id)?.[reaction] ??
                    0)
                  : (persistedStatsByWidget.get(widget.id)?.[reaction] ?? 0),
              })),
            };
          });
      })(),
    },
    speakerQuestions: (() => {
      const qSet =
        view.reportSpeakerQuestionIds.length > 0 ? new Set(view.reportSpeakerQuestionIds) : null;
      const items = qSet === null ? speakerItems : speakerItems.filter((item) => qSet.has(item.id));
      return {
        enabled: view.speakerQuestionsEnabled,
        total: qSet === null ? total : items.length,
        onScreen,
        sessions: speakerSessionsNorm.sessions.map((s) => ({ id: s.id, name: s.name })),
        items,
      };
    })(),
    feedback: feedbackForms,
    subQuizParticipantTables,
    banners: buildReportBanners(view),
  };
}

export async function activateNextQuestion(quizId: string, subQuizId?: string) {
  invalidateSubmitQuestionCacheForQuiz(quizId);
  const sq = subQuizId
    ? await prisma.subQuiz.findFirst({ where: { id: subQuizId, quizId } })
    : await prisma.subQuiz.findFirst({ where: { quizId }, orderBy: { sortOrder: "asc" } });
  if (!sq) throw new Error("SubQuiz not found");
  const questions = await prisma.question.findMany({
    where: { subQuizId: sq.id },
    orderBy: { order: "asc" },
  });
  const nextQuestion = questions[sq.currentQuestionIndex];
  if (!nextQuestion) throw new Error("No more questions");

  await prisma.$transaction([
    prisma.question.updateMany({
      where: { quizId },
      data: { isActive: false },
    }),
    prisma.question.update({
      where: { id: nextQuestion.id },
      data: { isActive: true, isClosed: false, activatedAt: new Date() },
    }),
    prisma.quiz.update({
      where: { id: quizId },
      data: { status: QuizStatus.LIVE },
    }),
  ]);

  return getQuizPublicState(quizId);
}

export async function closeQuestion(quizId: string, questionId: string) {
  invalidateSubmitQuestionCacheForQuiz(quizId);
  const q = await prisma.question.findFirst({ where: { id: questionId, quizId } });
  if (!q) throw new Error("Question not found");
  await prisma.question.updateMany({
    where: { id: questionId, quizId },
    data: { isClosed: true, isActive: false },
  });
  if (q.subQuizId) {
    await prisma.subQuiz.update({
      where: { id: q.subQuizId },
      data: { currentQuestionIndex: { increment: 1 } },
    });
  }
  return getDashboardResults(quizId);
}

export async function setQuestionEnabled(quizId: string, questionId: string, enabled: boolean) {
  invalidateSubmitQuestionCacheForQuiz(quizId);
  const question = await prisma.question.findFirst({
    where: { id: questionId, quizId },
  });
  if (!question) throw new Error("Question not found");

  if (enabled) {
    if (question.subQuizId == null) {
      const debateSeriesId = question.debateSeriesId?.trim() || null;
      await prisma.$transaction([
        prisma.question.updateMany({
          where: { quizId, subQuizId: { not: null } },
          data: { isActive: false, isClosed: true },
        }),
        // В серии дебатов на телефон — только один раунд.
        ...(debateSeriesId
          ? [
              prisma.question.updateMany({
                where: {
                  quizId,
                  subQuizId: null,
                  debateSeriesId,
                  id: { not: questionId },
                },
                data: { isActive: false, isClosed: true },
              }),
            ]
          : []),
        prisma.question.update({
          where: { id: questionId },
          data: { isActive: true, isClosed: false, activatedAt: new Date() },
        }),
        prisma.quiz.update({
          where: { id: quizId },
          data: { status: QuizStatus.LIVE },
        }),
      ]);
    } else {
      await prisma.$transaction([
        prisma.question.updateMany({
          where: { quizId, id: { not: questionId } },
          data: { isActive: false, isClosed: true },
        }),
        prisma.question.update({
          where: { id: questionId },
          data: { isActive: true, isClosed: false, activatedAt: new Date() },
        }),
        prisma.quiz.update({
          where: { id: quizId },
          data: { status: QuizStatus.LIVE },
        }),
      ]);
    }
    if (question.subQuizId) {
      const ordered = await prisma.question.findMany({
        where: { subQuizId: question.subQuizId },
        orderBy: { order: "asc" },
        select: { id: true },
      });
      const idx = ordered.findIndex((x) => x.id === questionId);
      if (idx >= 0) {
        await prisma.subQuiz.update({
          where: { id: question.subQuizId },
          data: { currentQuestionIndex: idx },
        });
      }
    }
  } else {
    await prisma.question.update({
      where: { id: questionId },
      data: { isActive: false, isClosed: true },
    });
  }

  return getQuizPublicState(quizId);
}

export async function finishQuiz(quizId: string) {
  invalidateSubmitQuestionCacheForQuiz(quizId);
  await prisma.$transaction([
    prisma.question.updateMany({
      where: { quizId, isActive: true },
      data: { isActive: false, isClosed: true },
    }),
    prisma.quiz.update({
      where: { id: quizId },
      data: { status: QuizStatus.FINISHED },
    }),
  ]);
  return getQuizPublicState(quizId);
}

/** Все вопросы сабквиза снимаются с экрана (isActive: false, isClosed: true). Статус комнаты Quiz не меняется. */
export async function closeSubQuiz(quizId: string, subQuizId: string) {
  const sq = await prisma.subQuiz.findFirst({ where: { id: subQuizId, quizId } });
  if (!sq) throw new Error("SubQuiz not found");
  await prisma.question.updateMany({
    where: { quizId, subQuizId },
    data: { isActive: false, isClosed: true },
  });
  return getQuizPublicState(quizId);
}

export async function startSubQuizAuto(quizId: string, subQuizId: string) {
  invalidateSubmitQuestionCacheForQuiz(quizId);
  const sq = await prisma.subQuiz.findFirst({ where: { id: subQuizId, quizId } });
  if (!sq) throw new Error("SubQuiz not found");
  await prisma.$transaction([
    prisma.question.updateMany({
      where: { quizId },
      data: { isActive: false, isClosed: true },
    }),
    prisma.question.updateMany({
      where: { quizId, subQuizId },
      data: { isActive: true, isClosed: false, activatedAt: new Date() },
    }),
    prisma.subQuiz.update({
      where: { id: subQuizId },
      data: { currentQuestionIndex: 0, questionFlowMode: QuestionFlowMode.AUTO },
    }),
    prisma.quiz.update({
      where: { id: quizId },
      data: { status: QuizStatus.LIVE },
    }),
  ]);
  return getQuizPublicState(quizId);
}

const PARTICIPANT_NICKNAME_MAX_LENGTH = 40;

async function isParticipantNicknameTaken(
  quizId: string,
  nickname: string,
  excludeParticipantId?: string,
): Promise<boolean> {
  const row = await prisma.participant.findFirst({
    where: {
      quizId,
      nickname: {
        equals: nickname,
        mode: "insensitive",
      },
      ...(excludeParticipantId ? { NOT: { id: excludeParticipantId } } : {}),
    },
    select: { id: true },
  });
  return row != null;
}

function buildParticipantNicknameWithSuffix(baseNickname: string, suffix: string): string {
  const maxBaseLength = Math.max(1, PARTICIPANT_NICKNAME_MAX_LENGTH - suffix.length);
  const trimmedBase = baseNickname.trim().slice(0, maxBaseLength).trimEnd();
  const safeBase = trimmedBase || baseNickname.trim().slice(0, 1) || "Игрок";
  return `${safeBase}${suffix}`;
}

async function resolveUniqueParticipantNickname(
  quizId: string,
  desiredNickname: string,
  excludeParticipantId?: string,
): Promise<string> {
  const baseNickname = desiredNickname.trim() || "Игрок";
  if (!(await isParticipantNicknameTaken(quizId, baseNickname, excludeParticipantId))) {
    return baseNickname;
  }
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const suffix = ` ${Math.floor(100 + Math.random() * 900)}`;
    const candidate = buildParticipantNicknameWithSuffix(baseNickname, suffix);
    if (!(await isParticipantNicknameTaken(quizId, candidate, excludeParticipantId))) {
      return candidate;
    }
  }
  const fallbackSuffix = ` ${Date.now() % 10000}`;
  return buildParticipantNicknameWithSuffix(baseNickname, fallbackSuffix);
}

export async function joinQuiz(payload: {
  slug: string;
  nickname: string;
  deviceId: string;
  fullName?: string;
  jobTitle?: string;
  company?: string;
  offers?: string;
  seeking?: string;
  phone?: string;
  email?: string;
}) {
  let nickname = payload.nickname.trim();
  if (containsProfanity(nickname)) {
    nickname = "Участник";
  }
  const quiz = await prisma.quiz.findUnique({
    where: { slug: payload.slug },
  });
  if (!quiz) throw new Error("Quiz not found");
  const currentParticipant = await prisma.participant.findUnique({
    where: {
      quizId_deviceId: { quizId: quiz.id, deviceId: payload.deviceId },
    },
    select: { id: true },
  });
  nickname = await resolveUniqueParticipantNickname(quiz.id, nickname, currentParticipant?.id);
  const profileCreate = {
    fullName: (payload.fullName ?? "").trim().slice(0, 120),
    jobTitle: (payload.jobTitle ?? "").trim().slice(0, 120),
    company: (payload.company ?? "").trim().slice(0, 120),
    offers: (payload.offers ?? "").trim().slice(0, 500),
    seeking: (payload.seeking ?? "").trim().slice(0, 500),
    phone: (payload.phone ?? "").trim().slice(0, 40),
    email: (payload.email ?? "").trim().slice(0, 120),
  };
  // Restore/rejoin без профиля не должен затирать уже сохранённые поля.
  const profileUpdate = {
    ...(payload.fullName !== undefined
      ? { fullName: payload.fullName.trim().slice(0, 120) }
      : null),
    ...(payload.jobTitle !== undefined
      ? { jobTitle: payload.jobTitle.trim().slice(0, 120) }
      : null),
    ...(payload.company !== undefined ? { company: payload.company.trim().slice(0, 120) } : null),
    ...(payload.offers !== undefined ? { offers: payload.offers.trim().slice(0, 500) } : null),
    ...(payload.seeking !== undefined ? { seeking: payload.seeking.trim().slice(0, 500) } : null),
    ...(payload.phone !== undefined ? { phone: payload.phone.trim().slice(0, 40) } : null),
    ...(payload.email !== undefined ? { email: payload.email.trim().slice(0, 120) } : null),
  };
  const participant = await prisma.participant.upsert({
    where: {
      quizId_deviceId: { quizId: quiz.id, deviceId: payload.deviceId },
    },
    create: {
      quizId: quiz.id,
      deviceId: payload.deviceId,
      nickname,
      ...profileCreate,
    },
    update: {
      nickname,
      ...profileUpdate,
    },
  });
  return {
    quizId: quiz.id,
    participantId: participant.id,
    nickname: participant.nickname,
    fullName: participant.fullName,
    jobTitle: participant.jobTitle,
    company: participant.company,
    offers: participant.offers,
    seeking: participant.seeking,
    phone: participant.phone,
    email: participant.email,
  };
}

export type ParticipantProfileFields = {
  fullName: string;
  jobTitle: string;
  company: string;
  offers: string;
  seeking: string;
  phone: string;
  email: string;
};

export async function getParticipantProfile(payload: {
  quizId: string;
  participantId: string;
}): Promise<(ParticipantProfileFields & { nickname: string }) | null> {
  const participant = await prisma.participant.findFirst({
    where: { id: payload.participantId, quizId: payload.quizId },
    select: {
      nickname: true,
      fullName: true,
      jobTitle: true,
      company: true,
      offers: true,
      seeking: true,
      phone: true,
      email: true,
    },
  });
  return participant;
}

export async function updateParticipantNickname(payload: {
  quizId: string;
  participantId: string;
  nickname: string;
  fullName?: string;
  jobTitle?: string;
  company?: string;
  offers?: string;
  seeking?: string;
  phone?: string;
  email?: string;
}) {
  let nickname = payload.nickname.trim();
  if (containsProfanity(nickname)) {
    nickname = "Участник";
  }
  const currentParticipant = await prisma.participant.findFirst({
    where: { id: payload.participantId, quizId: payload.quizId },
    select: { id: true },
  });
  if (!currentParticipant) throw new Error("Participant not found");
  nickname = await resolveUniqueParticipantNickname(
    payload.quizId,
    nickname,
    payload.participantId,
  );
  const updated = await prisma.participant.update({
    where: { id: payload.participantId },
    data: {
      nickname,
      ...(payload.fullName !== undefined
        ? { fullName: payload.fullName.trim().slice(0, 120) }
        : null),
      ...(payload.jobTitle !== undefined
        ? { jobTitle: payload.jobTitle.trim().slice(0, 120) }
        : null),
      ...(payload.company !== undefined ? { company: payload.company.trim().slice(0, 120) } : null),
      ...(payload.offers !== undefined ? { offers: payload.offers.trim().slice(0, 500) } : null),
      ...(payload.seeking !== undefined ? { seeking: payload.seeking.trim().slice(0, 500) } : null),
      ...(payload.phone !== undefined ? { phone: payload.phone.trim().slice(0, 40) } : null),
      ...(payload.email !== undefined ? { email: payload.email.trim().slice(0, 120) } : null),
    },
    select: {
      nickname: true,
      fullName: true,
      jobTitle: true,
      company: true,
      offers: true,
      seeking: true,
      phone: true,
      email: true,
    },
  });
  return updated;
}

async function loadSubmitQuestion(
  quizId: string,
  questionId: string,
): Promise<SubmitQuestionRow | null> {
  const cached = getCachedSubmitQuestion(quizId, questionId);
  if (cached) return cached;
  const question = await prisma.question.findFirst({
    where: { id: questionId, quizId },
    include: { options: { orderBy: { sortOrder: "asc" } } },
  });
  if (question) setCachedSubmitQuestion(quizId, questionId, question);
  return question;
}

function isAnswerUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** create с игнором гонки двойного submit (unique questionId+participantId). */
async function createAnswerIgnoringDuplicate(
  data: Prisma.AnswerCreateInput | Prisma.AnswerUncheckedCreateInput,
): Promise<"created" | "duplicate"> {
  try {
    await prisma.answer.create({ data });
    return "created";
  } catch (error) {
    if (isAnswerUniqueViolation(error)) return "duplicate";
    throw error;
  }
}

export async function submitAnswer(payload: {
  quizId: string;
  questionId: string;
  optionIds?: string[];
  rankedOptionIds?: string[];
  tagAnswers?: string[];
  participantId: string;
  /** Участник уже проверен при join (socket handler). */
  trustedParticipant?: boolean;
}) {
  const participantPromise = payload.trustedParticipant
    ? Promise.resolve({ id: payload.participantId })
    : prisma.participant.findFirst({
        where: { id: payload.participantId, quizId: payload.quizId },
        select: { id: true },
      });
  const [participant, question] = await Promise.all([
    participantPromise,
    loadSubmitQuestion(payload.quizId, payload.questionId),
  ]);
  if (!participant) {
    throw new Error("Participant not found");
  }
  if (!question) throw new Error("Question not found");
  if (!question.isActive || question.isClosed) throw new Error("Question is not open");

  const existing = await prisma.answer.findUnique({
    where: {
      questionId_participantId: {
        questionId: payload.questionId,
        participantId: payload.participantId,
      },
    },
  });
  if (existing) {
    // Идемпотентность: повтор того же ответа (двойной тап / reconnect) — успех, не ошибка.
    if (isStoredAnswerValidForQuestion(question, existing.selectedOptionIds)) {
      return;
    }
    await prisma.answer.delete({
      where: {
        questionId_participantId: {
          questionId: payload.questionId,
          participantId: payload.participantId,
        },
      },
    });
    void invalidateDashboardResultsCache(payload.quizId);
  }

  const responseMs = computeResponseMs(Date.now(), question.activatedAt);
  const geoDictionary = question.geoPollDictionary?.trim() || null;

  if (geoDictionary) {
    const rawGeoAnswers = payload.tagAnswers ?? [];
    if (rawGeoAnswers.length !== 1) {
      throw new Error("Geo poll requires exactly one answer");
    }
    const resolved = resolveGeoPollEntry(geoDictionary, rawGeoAnswers[0]!);
    if (!resolved) {
      throw new Error("Answer must be from the dictionary");
    }
    const created = await createAnswerIgnoringDuplicate({
      quizId: payload.quizId,
      questionId: payload.questionId,
      participantId: payload.participantId,
      selectedOptionIds: JSON.stringify([resolved.key]),
      isCorrect: false,
      scoreAwarded: 0,
      responseMs,
    });
    if (created === "created") void invalidateDashboardResultsCache(payload.quizId);
    return;
  }

  if (question.type === QuestionType.RANKING) {
    const ranked = payload.rankedOptionIds ?? [];
    const expectedIds = rankingExpectedIdsFromQuestion(
      question.options,
      question.rankingKind,
      question.rankingPointsByRank,
    );
    const expectedSet = new Set(expectedIds);
    if (ranked.length !== expectedIds.length) {
      throw new Error("Ranking must list each option exactly once");
    }
    if (new Set(ranked).size !== ranked.length) {
      throw new Error("Duplicate options in ranking");
    }
    for (const id of ranked) {
      if (!expectedSet.has(id)) throw new Error("Invalid option id in ranking");
    }
    const tiers = parseRankingTiersJson(question.rankingPointsByRank);
    const useTiers = tiers != null && tiers.length === expectedIds.length;

    if (question.rankingKind === RankingKind.JURY) {
      if (!useTiers) {
        throw new Error("Jury ranking requires points for each rank");
      }
      const createdJury = await createAnswerIgnoringDuplicate({
        quizId: payload.quizId,
        questionId: payload.questionId,
        participantId: payload.participantId,
        selectedOptionIds: JSON.stringify(ranked),
        isCorrect: false,
        scoreAwarded: 0,
        responseMs,
      });
      if (createdJury === "created") void invalidateDashboardResultsCache(payload.quizId);
      return;
    }

    const isCorrect =
      question.scoringMode === ScoringMode.QUIZ && evaluateRankingAnswer(expectedIds, ranked);
    const scoreAwarded =
      question.scoringMode === ScoringMode.QUIZ && isCorrect ? question.points : 0;
    const createdRank = await createAnswerIgnoringDuplicate({
      quizId: payload.quizId,
      questionId: payload.questionId,
      participantId: payload.participantId,
      selectedOptionIds: JSON.stringify(ranked),
      isCorrect,
      scoreAwarded,
      responseMs,
    });
    if (createdRank === "created") void invalidateDashboardResultsCache(payload.quizId);
    return;
  }

  const rawTagAnswers = payload.tagAnswers ?? [];
  const tagAnswersForScore = rawTagAnswers.filter((t) => !containsProfanity(t));

  const selected = [...new Set(payload.optionIds ?? [])].sort();
  const tagCloudCtx =
    question.type === QuestionType.TAG_CLOUD
      ? resolveTagCloudScoringContext({
          isTagCloud: true,
          scoringModeQuiz: question.scoringMode === ScoringMode.QUIZ,
          inSubQuiz: question.subQuizId != null,
        })
      : null;
  const tagCloudQuiz = tagCloudCtx?.scoringMode === "quiz";
  const tagCloudPollWithReference =
    question.type === QuestionType.TAG_CLOUD &&
    tagCloudCtx?.scoringMode === "poll" &&
    question.options.some((o) => o.isCorrect);
  const useComparableTagCloud = tagCloudQuiz || tagCloudPollWithReference;
  const expandedTagLines = expandTagCloudSubmitLines(tagAnswersForScore);
  const normalizedTags = (
    useComparableTagCloud ? expandedTagLines : expandedTagLines.map(normalizeTag).filter(Boolean)
  ).filter(Boolean);
  if (question.type === QuestionType.TAG_CLOUD) {
    if (normalizedTags.length < 1) {
      if (rawTagAnswers.length < 1) {
        throw new Error("At least one tag is required");
      }
    }
    if (normalizedTags.length > Math.max(1, question.maxAnswers)) {
      throw new Error(`Too many tags: max ${question.maxAnswers}`);
    }
  } else if (question.type === QuestionType.TEMPERATURE || question.type === QuestionType.FACT) {
    if (selected.length !== 1) {
      throw new Error(
        question.type === QuestionType.FACT
          ? "Fact requires exactly one option"
          : "Temperature requires exactly one option",
      );
    }
  } else if (question.type === QuestionType.MULTI) {
    if (selected.length < 1) {
      throw new Error("At least one option is required");
    }
    const maxAnswers = resolveMultiMaxAnswers(question.maxAnswers, question.options.length);
    if (selected.length > maxAnswers) {
      throw new Error(`Too many options: max ${maxAnswers}`);
    }
  } else if (selected.length < 1) {
    throw new Error("At least one option is required");
  }
  let isCorrect = false;
  let scoreAwarded = 0;
  if (question.type === QuestionType.TAG_CLOUD && (tagCloudQuiz || tagCloudPollWithReference)) {
    const referenceTags = buildTagCloudReferenceTags(
      question.options,
      parseTagCloudTierPoints(question.rankingPointsByRank),
      tagCloudCtx!.referenceScope,
    );
    const evaluated = evaluateTagCloudSubmission({
      referenceTags,
      userTagsComparable: normalizedTags,
      maxAnswers: Math.max(1, question.maxAnswers),
      fullCreditPoints: question.points,
      scoringMode: tagCloudCtx!.scoringMode,
    });
    isCorrect = evaluated.isCorrect;
    scoreAwarded = evaluated.scoreAwarded;
  } else if (question.type === QuestionType.TEMPERATURE || question.type === QuestionType.FACT) {
    isCorrect = false;
    scoreAwarded = 0;
  } else if (question.type !== QuestionType.TAG_CLOUD) {
    isCorrect = evaluateAnswer(question as QuestionWithOptions, selected);
    scoreAwarded = question.scoringMode === ScoringMode.QUIZ && isCorrect ? question.points : 0;
  }

  const created = await createAnswerIgnoringDuplicate({
    quizId: payload.quizId,
    questionId: payload.questionId,
    participantId: payload.participantId,
    selectedOptionIds: JSON.stringify(
      question.type === QuestionType.TAG_CLOUD ? normalizedTags : selected,
    ),
    isCorrect,
    scoreAwarded,
    responseMs,
  });
  if (created === "created") void invalidateDashboardResultsCache(payload.quizId);
}

export async function resetParticipantAnswers(quizId: string, participantId: string) {
  await prisma.answer.deleteMany({
    where: { quizId, participantId },
  });
  await invalidateDashboardResultsCache(quizId);
  return getDashboardResults(quizId);
}

export async function resetQuestionAnswers(quizId: string, questionId: string) {
  await prisma.answer.deleteMany({
    where: { quizId, questionId },
  });
  await clearQuestionManualDisplay(quizId, questionId);
  await invalidateDashboardResultsCache(quizId);
  return getDashboardResults(quizId);
}

export async function resetAllQuizAnswers(quizId: string) {
  await prisma.answer.deleteMany({
    where: { quizId },
  });
  await clearAllQuestionManualDisplay(quizId);
  await invalidateDashboardResultsCache(quizId);
  return getDashboardResults(quizId);
}

export async function resetSubQuizAnswers(quizId: string, subQuizId: string) {
  const questions = await prisma.question.findMany({
    where: { quizId, subQuizId },
    select: { id: true },
  });
  const questionIds = questions.map((q) => q.id);
  if (questionIds.length > 0) {
    await prisma.answer.deleteMany({
      where: { quizId, questionId: { in: questionIds } },
    });
    await clearQuestionsManualDisplay(quizId, questionIds);
  }
  await invalidateDashboardResultsCache(quizId);
  return questionIds;
}

async function clearQuestionManualDisplay(quizId: string, questionId: string): Promise<void> {
  const qid = questionId.trim();
  if (!qid) return;
  const prev = await getStoredPublicView(quizId);
  if (!prev.tagCloudManualByQuestionId[qid]) return;
  const nextManual: TagCloudManualByQuestionId = { ...prev.tagCloudManualByQuestionId };
  delete nextManual[qid];
  await saveStoredPublicView(quizId, {
    ...prev,
    tagCloudManualByQuestionId: nextManual,
  });
}

async function clearQuestionsManualDisplay(quizId: string, questionIds: string[]): Promise<void> {
  if (questionIds.length === 0) return;
  const prev = await getStoredPublicView(quizId);
  const ids = new Set(questionIds.map((id) => id.trim()).filter(Boolean));
  const nextManual: TagCloudManualByQuestionId = { ...prev.tagCloudManualByQuestionId };
  let changed = false;
  for (const id of ids) {
    if (!nextManual[id]) continue;
    delete nextManual[id];
    changed = true;
  }
  if (!changed) return;
  await saveStoredPublicView(quizId, {
    ...prev,
    tagCloudManualByQuestionId: nextManual,
  });
}

async function clearAllQuestionManualDisplay(quizId: string): Promise<void> {
  const prev = await getStoredPublicView(quizId);
  if (Object.keys(prev.tagCloudManualByQuestionId).length === 0) return;
  await saveStoredPublicView(quizId, {
    ...prev,
    tagCloudManualByQuestionId: {},
  });
}

export type StandaloneVoteAdminDetail = {
  question: {
    id: string;
    text: string;
    type: "single" | "multi" | "tag_cloud" | "ranking" | "temperature" | "fact";
    rankingProjectorMetric?: "avg_rank" | "avg_score" | "total_score";
    rankingKind?: "quiz" | "jury";
  };
  firstCorrect: null | { participantId: string; nickname: string; submittedAt: string };
  optionStats: Array<{
    optionId: string;
    text: string;
    imageUrl?: string;
    count: number;
    isCorrect: boolean;
    color?: string;
    avgRank?: number;
    avgScore?: number;
    totalScore?: number;
    lat?: number;
    lon?: number;
  }>;
  tagCloud: Array<{ text: string; count: number }>;
  answerRows: Array<{
    participantId: string;
    nickname: string;
    submittedAt: string;
    labels: string[];
    isCorrect: boolean;
  }>;
};

export async function getStandaloneVoteAdminDetail(
  eventName: string,
  questionId: string,
): Promise<StandaloneVoteAdminDetail | null> {
  const room = await prisma.quiz.findUnique({ where: { slug: eventName } });
  if (!room) return null;
  const q = await prisma.question.findFirst({
    where: { id: questionId, quizId: room.id, subQuizId: null },
    include: { options: { orderBy: { sortOrder: "asc" } } },
  });
  if (!q) return null;

  const answers = await prisma.answer.findMany({
    where: { questionId },
    include: { participant: true },
    orderBy: { submittedAt: "asc" },
  });

  const optionById = Object.fromEntries(q.options.map((o) => [o.id, o.text]));
  const correctOptionCount = q.options.filter((o) => o.isCorrect).length;

  let firstCorrect: StandaloneVoteAdminDetail["firstCorrect"] = null;
  if (
    (q.type === QuestionType.SINGLE && correctOptionCount === 1) ||
    (q.type === QuestionType.RANKING && q.rankingKind === RankingKind.QUIZ)
  ) {
    const hit = answers.find((a) => a.isCorrect);
    if (hit) {
      firstCorrect = {
        participantId: hit.participant.id,
        nickname: hit.participant.nickname,
        submittedAt: hit.submittedAt.toISOString(),
      };
    }
  }

  const sortedOpts = [...q.options].sort((a, b) => a.sortOrder - b.sortOrder);
  let optionStats: StandaloneVoteAdminDetail["optionStats"];
  const geoDictionary = q.geoPollDictionary?.trim() || null;
  if (geoDictionary) {
    const counts: Record<string, number> = {};
    answers.forEach((a) => {
      parseSelectedIds(a.selectedOptionIds).forEach((tag) => {
        const resolved = resolveGeoPollEntry(geoDictionary, tag);
        if (!resolved) return;
        counts[resolved.key] = (counts[resolved.key] ?? 0) + 1;
      });
    });
    optionStats = Object.entries(counts)
      .map(([key, count]) => {
        const resolved = resolveGeoPollEntry(geoDictionary, key);
        return {
          optionId: key,
          text: resolved?.label ?? geoPollEntryLabel(geoDictionary, key),
          count,
          isCorrect: false,
          lat: resolved?.lat,
          lon: resolved?.lon,
        };
      })
      .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text, "ru"));
  } else if (q.type === QuestionType.RANKING) {
    const n = sortedOpts.length;
    const expectedIds = rankingExpectedIdsFromQuestion(
      sortedOpts,
      q.rankingKind,
      q.rankingPointsByRank,
    );
    const isJury = q.rankingKind === RankingKind.JURY;
    const tiers = parseRankingTiersJson(q.rankingPointsByRank);
    const useTiers = isJury && tiers != null && tiers.length === n;
    const sumsRank: Record<string, number> = {};
    const sumsAvgScore: Record<string, number> = {};
    const sumsTotalScore: Record<string, number> = {};
    sortedOpts.forEach((o) => {
      sumsRank[o.id] = 0;
      sumsAvgScore[o.id] = 0;
      sumsTotalScore[o.id] = 0;
    });
    let answerCount = 0;
    for (const a of answers) {
      const ranked = parseSelectedIds(a.selectedOptionIds);
      if (ranked.length !== n) continue;
      answerCount += 1;
      ranked.forEach((id, idx) => {
        if (id in sumsRank) sumsRank[id] += idx + 1;
      });
      if (useTiers) {
        for (let i = 0; i < n; i++) {
          const id = ranked[i]!;
          const ok = isJury || ranked[i] === expectedIds[i];
          if (ok && id in sumsAvgScore) {
            const pts = tiers![i] ?? 0;
            sumsAvgScore[id] += pts;
            sumsTotalScore[id] += pts;
          }
        }
      } else if (!isJury) {
        for (let i = 0; i < n; i++) {
          const id = ranked[i]!;
          if (ranked[i] === expectedIds[i] && id in sumsAvgScore) {
            sumsAvgScore[id] += 1;
            sumsTotalScore[id] += 1;
          }
        }
      }
    }
    optionStats = sortedOpts.map((o) => ({
      optionId: o.id,
      text: o.text,
      imageUrl: o.imageUrl ?? undefined,
      count: answerCount,
      isCorrect: o.isCorrect,
      color: sanitizeOptionColor(o.color) ?? undefined,
      avgRank: answerCount > 0 ? sumsRank[o.id]! / answerCount : 0,
      avgScore:
        answerCount > 0 && (useTiers || !isJury) ? sumsAvgScore[o.id]! / answerCount : undefined,
      totalScore: useTiers || !isJury ? sumsTotalScore[o.id]! : undefined,
    }));
  } else {
    const optionCounts: Record<string, number> = {};
    sortedOpts.forEach((o) => {
      optionCounts[o.id] = 0;
    });
    answers.forEach((a) => {
      parseSelectedIds(a.selectedOptionIds).forEach((id) => {
        if (id in optionCounts) optionCounts[id] += 1;
      });
    });
    optionStats = sortedOpts.map((o) => ({
      optionId: o.id,
      text: o.text,
      imageUrl: o.imageUrl ?? undefined,
      count: optionCounts[o.id] ?? 0,
      isCorrect: o.isCorrect,
      color: sanitizeOptionColor(o.color) ?? undefined,
    }));
  }

  const tagCloud =
    q.type === QuestionType.TAG_CLOUD
      ? Object.entries(
          answers.reduce<Record<string, number>>((acc, answer) => {
            parseTagAnswers(answer.selectedOptionIds, false).forEach((tag) => {
              const key = normalizeTagComparable(tag);
              if (!key) return;
              acc[key] = (acc[key] ?? 0) + 1;
            });
            return acc;
          }, {}),
        )
          .map(([text, count]) => ({ text, count }))
          .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text, "ru"))
      : [];

  const answerRows = answers.map((a) => {
    const ids = parseSelectedIds(a.selectedOptionIds);
    const labels = geoDictionary
      ? ids.map((key) => geoPollEntryLabel(geoDictionary, key))
      : q.type === QuestionType.TAG_CLOUD
        ? parseTagAnswers(a.selectedOptionIds, false)
        : ids.map((id) => optionById[id] ?? id);
    return {
      participantId: a.participant.id,
      nickname: a.participant.nickname,
      submittedAt: a.submittedAt.toISOString(),
      labels,
      isCorrect: a.isCorrect,
    };
  });

  return {
    question: {
      id: q.id,
      text: q.text,
      type: prismaTypeToApi(q.type),
      rankingProjectorMetric:
        q.type === QuestionType.RANKING ? rankingMetricToApi(q.rankingProjectorMetric) : undefined,
      rankingKind: q.type === QuestionType.RANKING ? rankingKindToApi(q.rankingKind) : undefined,
    },
    firstCorrect,
    optionStats,
    tagCloud,
    answerRows,
  };
}
