import { z } from "zod";
import {
  isValidVoteFillColor,
  isValidVoteOptionBorderColor,
  isValidVoteQuestionTextColor,
  isValidBannerLinkUrl,
  optionHasImage,
  optionHasTextOrImage,
  PROJECTOR_JOIN_QR_TEXT_MAX_LENGTH,
} from "@meyouquize/shared";

function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function isSafeClientAssetUrl(value: string): boolean {
  const v = value.trim();
  if (!v) return false;
  if (v.startsWith("/")) return true;
  return isHttpUrl(v);
}

function isBannerLinkUrl(value: string): boolean {
  return isValidBannerLinkUrl(value);
}

const externalHttpUrlSchema = z.string().trim().min(1).max(1000).refine(isHttpUrl, {
  message: "URL must use http or https",
});

const bannerLinkUrlSchema = z.string().trim().min(1).max(1000).refine(isBannerLinkUrl, {
  message: "Link must be http(s), mailto: or email address",
});

const clientAssetUrlSchema = z.string().trim().min(1).max(1000).refine(isSafeClientAssetUrl, {
  message: "Asset URL must be absolute http(s) or start with /",
});
const optionalExternalHttpUrlSchema = z.union([externalHttpUrlSchema, z.literal("")]).optional();
const optionalBannerLinkUrlSchema = z.union([bannerLinkUrlSchema, z.literal("")]).optional();
const optionalClientAssetUrlSchema = z.union([clientAssetUrlSchema, z.literal("")]).optional();

const optionInputSchema = z.object({
  text: z.string(),
  isCorrect: z.boolean(),
  imageUrl: optionalClientAssetUrlSchema,
  weight: z.number().int().min(0).max(100).optional(),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .optional(),
});

const questionSchema = z
  .object({
    id: z.string().min(1).optional(),
    text: z.string(),
    imageUrl: optionalClientAssetUrlSchema,
    type: z.enum(["single", "multi", "tag_cloud", "ranking", "temperature", "fact"]),
    points: z.coerce.number().int().min(1).max(10_000).default(1),
    maxAnswers: z.coerce.number().int().min(1).max(5).optional(),
    scoringMode: z.enum(["poll", "quiz"]).optional(),
    projectorShowFirstCorrect: z.boolean().optional(),
    projectorFirstCorrectWinnersCount: z.number().int().min(1).max(20).optional(),
    rankingPointsByRank: z.array(z.number().int().min(0).max(10_000)).nullable().optional(),
    rankingProjectorMetric: z.enum(["avg_rank", "avg_score", "total_score"]).optional(),
    rankingKind: z.enum(["quiz", "jury"]).optional(),
    rankingPlayerHint: z.string().trim().max(300).nullable().optional(),
    tagCloudPlayerHint: z.string().trim().max(300).nullable().optional(),
    temperatureSubtitle: z.string().trim().max(300).nullable().optional(),
    factProjectorOrientation: z.enum(["vertical", "horizontal"]).nullable().optional(),
    debateBaselineQuestionId: z.string().trim().min(1).max(80).nullable().optional(),
    projectorDebateLayout: z.boolean().optional(),
    debateSeriesId: z.string().trim().min(1).max(80).nullable().optional(),
    debateRoundIndex: z.number().int().min(0).max(99).nullable().optional(),
    debateSeriesResultTitle: z.string().trim().max(200).nullable().optional(),
    geoPollDictionary: z.string().trim().min(1).max(80).nullable().optional(),
    adminDone: z.boolean().optional(),
    options: z.array(optionInputSchema),
  })
  .superRefine((value, ctx) => {
    if (!optionHasTextOrImage(value.text, value.imageUrl)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "У вопроса должен быть текст или картинка",
        path: ["text"],
      });
    }
    if (value.geoPollDictionary?.trim()) {
      if (value.type !== "single") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Geo poll поддерживается только для типа single",
          path: ["type"],
        });
      }
      return;
    }
    if (value.type === "tag_cloud") {
      const sm = value.scoringMode ?? "poll";
      if (sm === "quiz") {
        if (value.options.length < 1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "В режиме квиза для облака тегов нужен хотя бы один эталонный тег",
            path: ["options"],
          });
        }
        if (
          value.rankingPointsByRank != null &&
          value.rankingPointsByRank !== undefined &&
          value.rankingPointsByRank.length > 0 &&
          value.rankingPointsByRank.length !== value.options.length
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Число баллов по тегам должно совпадать с числом эталонных тегов",
            path: ["rankingPointsByRank"],
          });
        }
      }
      for (let idx = 0; idx < value.options.length; idx += 1) {
        const opt = value.options[idx]!;
        if (optionHasImage(opt.imageUrl)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Для облака тегов картинки у вариантов не поддерживаются",
            path: ["options", idx, "imageUrl"],
          });
        }
      }
      return;
    }
    if (value.type === "ranking") {
      if (value.options.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Для ранжирования нужно не меньше трёх вариантов",
          path: ["options"],
        });
      }
      if (
        value.rankingPointsByRank != null &&
        value.rankingPointsByRank !== undefined &&
        value.rankingPointsByRank.length !== value.options.length
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Число баллов по позициям должно совпадать с числом вариантов",
          path: ["rankingPointsByRank"],
        });
      }
      if (value.rankingKind === "jury") {
        if (
          value.rankingPointsByRank == null ||
          value.rankingPointsByRank.length !== value.options.length
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "В режиме жюри задайте баллы для каждой позиции",
            path: ["rankingPointsByRank"],
          });
        }
      }
      for (let idx = 0; idx < value.options.length; idx += 1) {
        const opt = value.options[idx]!;
        if (!optionHasTextOrImage(opt.text, opt.imageUrl)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "У варианта должен быть текст или картинка",
            path: ["options", idx, "text"],
          });
        }
      }
      return;
    }
    if (value.type === "temperature") {
      if (value.options.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Для измерения температуры нужно не меньше двух вариантов",
          path: ["options"],
        });
      }
      for (let idx = 0; idx < value.options.length; idx += 1) {
        const opt = value.options[idx]!;
        if (!optionHasTextOrImage(opt.text, opt.imageUrl)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "У варианта должен быть текст или картинка",
            path: ["options", idx, "text"],
          });
        }
        if (opt.weight == null || !Number.isFinite(opt.weight)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "У каждого варианта температуры задайте вес 0–100",
            path: ["options", idx, "weight"],
          });
        }
      }
      return;
    }
    if (value.type === "fact") {
      if (value.options.length !== 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Для факта нужно ровно два варианта",
          path: ["options"],
        });
      }
      for (let idx = 0; idx < value.options.length; idx += 1) {
        const opt = value.options[idx]!;
        if (!optionHasTextOrImage(opt.text, opt.imageUrl)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "У варианта должен быть текст или картинка",
            path: ["options", idx, "text"],
          });
        }
      }
      return;
    }
    for (let idx = 0; idx < value.options.length; idx += 1) {
      const opt = value.options[idx]!;
      if (!optionHasTextOrImage(opt.text, opt.imageUrl)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "У варианта должен быть текст или картинка",
          path: ["options", idx, "text"],
        });
      }
    }
    if (value.options.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Options must contain at least 2 items",
        path: ["options"],
      });
    }
  });

const subQuizBlockSchema = z
  .object({
    id: z.string().min(1).optional(),
    title: z.string().min(1).max(120),
    questionFlowMode: z.enum(["manual", "auto"]).optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
    questions: z.array(questionSchema),
  })
  .superRefine((block, ctx) => {
    block.questions.forEach((question, index) => {
      if (question.geoPollDictionary?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Геоопрос недоступен в квизах",
          path: ["questions", index, "geoPollDictionary"],
        });
      }
      if (question.projectorDebateLayout === true || question.debateSeriesId?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Дебаты недоступны в квизах",
          path: ["questions", index, "projectorDebateLayout"],
        });
      }
      if (question.type === "temperature") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Измерение температуры недоступно в квизах",
          path: ["questions", index, "type"],
        });
      }
      if (question.type === "fact") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Факт недоступен в квизах",
          path: ["questions", index, "type"],
        });
      }
    });
  });

export const adminAuthSchema = z.object({
  login: z.string().min(1),
  password: z.string().min(1),
});

export const createAdminUserSchema = z.object({
  login: z.string().trim().min(3).max(80),
  password: z.string().trim().min(8).max(200),
});

export const updateAdminUserSchema = z
  .object({
    login: z.string().trim().min(3).max(80).optional(),
    password: z.string().trim().min(8).max(200).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.login === undefined && val.password === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one field is required",
        path: [],
      });
    }
  });

export const adminChangePasswordSchema = z.object({
  currentPassword: z.string().trim().min(1),
  newPassword: z.string().trim().min(8).max(200),
});

export const createRoomSchema = z.object({
  eventName: z
    .string()
    .min(3)
    .max(60)
    .regex(/^[a-zA-Z0-9_-]+$/),
  title: z.string().min(1).max(120),
});

export const updateRoomSchema = z.object({
  title: z.string().max(120),
});

export const patchSubQuizTitleSchema = z.object({
  title: z.string().max(120),
});

export const replaceRoomContentSchema = z.object({
  subQuizzes: z.array(subQuizBlockSchema),
  standaloneQuestions: z.array(questionSchema),
});

/** Частичное обновление настроек проектора у вопроса без replace всей комнаты (ответы не трогаем). */
export const patchQuestionProjectorSchema = z
  .object({
    projectorShowFirstCorrect: z.boolean().optional(),
    projectorFirstCorrectWinnersCount: z.number().int().min(1).max(20).optional(),
    rankingProjectorMetric: z.enum(["avg_rank", "avg_score", "total_score"]).optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (
      val.projectorShowFirstCorrect === undefined &&
      val.projectorFirstCorrectWinnersCount === undefined &&
      val.rankingProjectorMetric === undefined
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one projector field is required",
        path: [],
      });
    }
  });

/** Перенос голосования в «отработанные» в админке (без replace всей комнаты). */
export const patchQuestionAdminDoneSchema = z
  .object({
    adminDone: z.boolean(),
  })
  .strict();

/** @deprecated */
export const replaceQuestionsSchema = replaceRoomContentSchema;

export const createQuizSchema = z.object({
  title: z.string().min(1),
  questions: z.array(questionSchema).min(1),
});

export const joinQuizSchema = z.object({
  slug: z.string().min(1),
  nickname: z.string().min(1).max(40),
  deviceId: z.string().min(1),
  fullName: z.string().max(120).optional(),
  jobTitle: z.string().max(120).optional(),
  company: z.string().max(120).optional(),
  offers: z.string().max(500).optional(),
  seeking: z.string().max(500).optional(),
  phone: z.string().max(40).optional(),
  email: z.string().max(120).optional(),
});

export const updateNicknameSchema = z.object({
  quizId: z.string().min(1),
  nickname: z.string().min(1).max(40),
  fullName: z.string().max(120).optional(),
  jobTitle: z.string().max(120).optional(),
  company: z.string().max(120).optional(),
  offers: z.string().max(500).optional(),
  seeking: z.string().max(500).optional(),
  phone: z.string().max(40).optional(),
  email: z.string().max(120).optional(),
});

export const getParticipantProfileSchema = z.object({
  quizId: z.string().min(1),
});

export const submitAnswerSchema = z.object({
  quizId: z.string().min(1),
  questionId: z.string().min(1),
  optionIds: z.array(z.string().min(1)).optional(),
  /** Полный порядок id вариантов (лучше → хуже) для типа RANKING */
  rankedOptionIds: z.array(z.string().min(1)).optional(),
  tagAnswers: z.array(z.string().min(1).max(80)).max(5).optional(),
});

export const playerSubQuizReportRequestSchema = z.object({
  quizId: z.string().trim().min(1).max(80),
  subQuizId: z.string().trim().min(1).max(80).optional(),
});

export const resetAnswersSchema = z.object({
  quizId: z.string().min(1),
});

export const resetQuestionAnswersSchema = z.object({
  quizId: z.string().min(1),
  questionId: z.string().min(1),
});

export const resetSubQuizAnswersSchema = z.object({
  quizId: z.string().min(1),
  subQuizId: z.string().min(1),
});

export const subscribeResultsSchema = z.object({
  slug: z.string().min(1),
  viewer: z.enum(["projector", "admin"]).optional(),
});

export const setPublicViewSchema = z.object({
  quizId: z.string().min(1),
  mode: z
    .enum([
      "title",
      "question",
      "leaderboard",
      "speaker_questions",
      "reactions",
      "randomizer",
      "photo_wall",
      "video_wall",
      "report",
      "debate_compare",
      "debate_series",
      "networking_profiles",
      "networking_stats",
      "networking_incomplete",
      "join_qr",
    ])
    .optional(),
  questionId: z.string().min(1).optional(),
  debateCompareQuestionId: z.string().trim().min(1).max(80).optional(),
  debateSeriesId: z.string().trim().min(1).max(80).optional(),
  debateSeriesView: z.enum(["cumulative", "round"]).optional(),
  debateSeriesQuestionIds: z.array(z.string().trim().min(1).max(80)).max(40).optional(),
  debateSeriesShowRounds: z.boolean().optional(),
  questionRevealStage: z.enum(["options", "results"]).optional(),
  highlightedLeadersCount: z.number().int().min(0).max(100).optional(),
  leaderboardSubQuizId: z.string().trim().max(80).optional(),
  showVoteCount: z.boolean().optional(),
  geoPollShowAnswerList: z.boolean().optional(),
  geoPollRegionHeatEnabled: z.boolean().optional(),
  showCorrectOption: z.boolean().optional(),
  showQuestionTitle: z.boolean().optional(),
  hiddenTagTexts: z.array(z.string().min(1).max(120)).max(300).optional(),
  injectedTagWords: z
    .array(
      z.object({
        text: z.string().min(1).max(120),
        count: z.number().int().min(1).max(100000),
      }),
    )
    .max(300)
    .optional(),
  tagCountOverrides: z
    .array(
      z.object({
        text: z.string().min(1).max(120),
        count: z.number().int().min(0).max(100000),
      }),
    )
    .max(300)
    .optional(),
  tagCloudManualByQuestionId: z
    .record(
      z.string().min(1).max(80),
      z.object({
        hiddenTagTexts: z.array(z.string().min(1).max(120)).max(300),
        injectedTagWords: z
          .array(
            z.object({
              text: z.string().min(1).max(120),
              count: z.number().int().min(1).max(100000),
            }),
          )
          .max(300),
        tagCountOverrides: z
          .array(
            z.object({
              text: z.string().min(1).max(120),
              count: z.number().int().min(0).max(100000),
            }),
          )
          .max(300),
      }),
    )
    .optional(),
  projectorBackground: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  cloudQuestionColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  cloudTagColors: z
    .array(z.string().regex(/^#([0-9a-fA-F]{6})$/))
    .length(5)
    .optional(),
  cloudTopTagColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  cloudCorrectTagColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  cloudDensity: z.number().int().min(0).max(100).optional(),
  cloudTagPadding: z.number().int().min(0).max(40).optional(),
  cloudSpiral: z.enum(["archimedean", "rectangular"]).optional(),
  cloudAnimationStrength: z.number().int().min(0).max(100).optional(),
  voteQuestionTextColor: z
    .string()
    .trim()
    .max(200)
    .refine(isValidVoteQuestionTextColor, {
      message: "Must be #RRGGBB or linear-gradient(deg, #hex 0%, #hex 100%)",
    })
    .optional(),
  voteOptionTextColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  voteOptionBorderColor: z
    .string()
    .trim()
    .max(80)
    .refine(isValidVoteOptionBorderColor, {
      message: "Must be #RRGGBB or rgba(r,g,b,a)",
    })
    .optional(),
  voteProgressTrackColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  voteProgressBarColor: z
    .string()
    .trim()
    .max(200)
    .refine(isValidVoteFillColor, {
      message: "Must be #RRGGBB or linear-gradient(deg, #hex 0%, #hex 100%)",
    })
    .optional(),
  geoPollMarkerColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  geoPollRegionFillIdle: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  geoPollRegionFillVoted: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  geoPollRegionStrokeIdle: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  geoPollRegionStrokeVoted: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  geoPollRegionHeatScale: z
    .enum(["region", "cold_warm", "magma", "teal_amber", "violet_gold"])
    .optional(),
  geoPollScreenBackground: z
    .string()
    .refine((value) => value === "transparent" || /^#([0-9a-fA-F]{6})$/.test(value), {
      message: "Must be transparent or #RRGGBB",
    })
    .optional(),
  networkingEnabled: z.boolean().optional(),
  networkingJoinFormMode: z
    .enum(["interactive", "networking", "pharma", "simple", "full"])
    .optional(),
  networkingJoinFormFields: z
    .object({
      company: z.boolean().optional(),
      offers: z.boolean().optional(),
      seeking: z.boolean().optional(),
      phone: z.boolean().optional(),
      email: z.boolean().optional(),
      companyRequired: z.boolean().optional(),
      offersRequired: z.boolean().optional(),
      seekingRequired: z.boolean().optional(),
      phoneRequired: z.boolean().optional(),
      emailRequired: z.boolean().optional(),
      jobTitleRequired: z.boolean().optional(),
    })
    .optional(),
  networkingJoinFormCopy: z
    .object({
      offersLabel: z.string().trim().max(60).optional(),
      seekingLabel: z.string().trim().max(60).optional(),
      offersPlaceholder: z.string().trim().max(160).optional(),
      seekingPlaceholder: z.string().trim().max(160).optional(),
      privacyPolicyUrl: z.string().trim().max(500).optional(),
    })
    .optional(),
  networkingDefaultTab: z.enum(["feed", "guests", "chats"]).optional(),
  networkingProfileBackgroundColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  networkingProfileTextColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  networkingProjectorIconColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  networkingNavIconColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  projectorTimeline: z
    .object({
      enabled: z.boolean(),
      playing: z.boolean(),
      frozen: z.boolean().optional(),
      suppressed: z.boolean().optional(),
      cursor: z.number().int().min(0),
      stepStartedAt: z.number().nullable(),
      steps: z
        .array(
          z.object({
            id: z.string().trim().min(1).max(80),
            mode: z.enum([
              "title",
              "question",
              "leaderboard",
              "speaker_questions",
              "reactions",
              "randomizer",
              "photo_wall",
              "video_wall",
              "debate_compare",
              "debate_series",
              "networking_profiles",
              "networking_stats",
              "networking_incomplete",
              "join_qr",
            ]),
            questionId: z.string().trim().min(1).max(80).optional(),
            debateCompareQuestionId: z.string().trim().min(1).max(80).optional(),
            debateSeriesId: z.string().trim().min(1).max(80).optional(),
            leaderboardSubQuizId: z.string().trim().min(1).max(80).optional(),
            durationSec: z.number().int().min(3).max(600),
          }),
        )
        .max(100),
    })
    .optional(),
  showFirstCorrectAnswerer: z.boolean().optional(),
  firstCorrectWinnersCount: z.number().int().min(1).max(20).optional(),
  speakerQuestionsEnabled: z.boolean().optional(),
  speakerQuestionSessions: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(80),
        name: z.string().trim().min(1).max(80),
        speakers: z.array(z.string().trim().min(1).max(80)).max(100),
      }),
    )
    .max(40)
    .optional(),
  activeSpeakerSessionId: z.string().trim().min(1).max(80).nullable().optional(),
  speakerQuestionsSpeakers: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  speakerQuestionsReactions: z.array(z.string().trim().min(1).max(16)).max(12).optional(),
  speakerQuestionsShowAuthorOnScreen: z.boolean().optional(),
  speakerQuestionsShowRecipientOnScreen: z.boolean().optional(),
  speakerQuestionsShowReactionsOnScreen: z.boolean().optional(),
  speakerQuestionsAllowAllSpeakersTarget: z.boolean().optional(),
  speakerQuestionsModeratorShowAll: z.boolean().optional(),
  showEventTitleOnPlayer: z.boolean().optional(),
  playerAutoJoinRandomNickname: z.boolean().optional(),
  playerBanners: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(80),
        linkUrl: optionalBannerLinkUrlSchema,
        backgroundUrl: optionalClientAssetUrlSchema,
        size: z.enum(["2x1", "1x1", "full"]).optional(),
        isVisible: z.boolean().optional(),
        visualStyle: z.enum(["image", "tile"]).optional(),
        text: z.string().trim().max(120).optional(),
        backgroundColor: z
          .string()
          .regex(/^#([0-9a-fA-F]{6})$/)
          .optional(),
        textColor: z
          .string()
          .regex(/^#([0-9a-fA-F]{6})$/)
          .optional(),
      }),
    )
    .max(50)
    .optional(),
  activePlayerBannerId: z.string().trim().min(1).max(80).optional(),
  speakerTileText: z.string().trim().max(120).optional(),
  speakerTileBackgroundColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  speakerTileTextColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  speakerTileVisible: z.boolean().optional(),
  programTileText: z.string().trim().max(120).optional(),
  programTileBackgroundColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  programTileTextColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  programTileLinkUrl: optionalExternalHttpUrlSchema,
  programTileVisible: z.boolean().optional(),
  photoWallTileVisible: z.boolean().optional(),
  videoWallTileVisible: z.boolean().optional(),
  playerQuizResultsTileVisible: z.boolean().optional(),
  playerQuizResultsTileText: z.string().trim().max(120).optional(),
  playerQuizResultsTileBackgroundColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  playerQuizResultsTileTextColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  playerQuizResultsSubQuizId: z.string().trim().max(80).optional(),
  playerQuizResultsSubQuizIds: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  playerTilesOrder: z.array(z.string().trim().min(1).max(120)).max(100).optional(),
  playerTilesGridColumns: z.union([z.literal(2), z.literal(3)]).optional(),
  reactionsOverlayText: z.string().trim().max(120).optional(),
  reactionsWidgets: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(80),
        title: z.string().trim().max(120),
        reactions: z.array(z.string().trim().min(1).max(16)).min(1).max(30),
      }),
    )
    .max(100)
    .optional(),
  playerVisibleResultQuestionIds: z.array(z.string().trim().min(1).max(80)).max(200).optional(),
  playerVisibleDebateSeriesIds: z.array(z.string().trim().min(1).max(80)).max(50).optional(),
  playerVoteOptionTextColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  playerVoteProgressTrackColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  playerVoteProgressBarColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  projectorJoinQrVisible: z.boolean().optional(),
  projectorBrowserZoom: z.number().min(0.5).max(5).optional(),
  projectorContentMaxWidthPx: z.number().int().min(800).max(7680).optional(),
  projectorJoinQrOverlayVisible: z.boolean().optional(),
  projectorJoinQrText: z.string().trim().max(PROJECTOR_JOIN_QR_TEXT_MAX_LENGTH).optional(),
  projectorJoinQrTextColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  projectorJoinQrOverlaySizePx: z.number().int().min(48).max(480).optional(),
  projectorJoinQrOverlayInsetVerticalPx: z.number().int().min(0).max(200).optional(),
  projectorJoinQrOverlayInsetHorizontalPx: z.number().int().min(0).max(200).optional(),
  projectorJoinQrOverlayInsetPx: z.number().int().min(0).max(200).optional(),
  projectorJoinQrOverlayCorner: z
    .enum(["top_right", "top_left", "bottom_right", "bottom_left"])
    .optional(),
  randomizerMode: z.enum(["names", "numbers"]).optional(),
  randomizerListMode: z.enum(["participants_only", "free_list"]).optional(),
  randomizerTitle: z.string().trim().max(120).optional(),
  randomizerNamesText: z.string().max(150_000).optional(),
  randomizerMinNumber: z.number().int().min(-1000000).max(1000000).optional(),
  randomizerMaxNumber: z.number().int().min(-1000000).max(1000000).optional(),
  randomizerWinnersCount: z.number().int().min(1).max(500).optional(),
  randomizerExcludeWinners: z.boolean().optional(),
  // До 240: ФИО · должность · номер аптеки (pharma / networking identity).
  randomizerSelectedWinners: z.array(z.string().trim().min(1).max(240)).max(10000).optional(),
  randomizerCurrentWinners: z.array(z.string().trim().min(1).max(240)).max(500).optional(),
  randomizerAnimationPool: z.array(z.string().trim().min(1).max(240)).max(10000).optional(),
  randomizerHistory: z
    .array(
      z.object({
        timestamp: z.string().trim().min(1).max(80),
        winners: z.array(z.string().trim().min(1).max(240)).min(1).max(50),
        mode: z.enum(["names", "numbers"]),
      }),
    )
    .max(200)
    .optional(),
  randomizerRunId: z.number().int().min(0).max(1000000000).optional(),
  photoWallBaseUrl: z.string().trim().max(500).optional(),
  photoWallImageCount: z.number().int().min(0).max(200).optional(),
  photoWallImageExt: z.enum(["jpeg", "jpg", "png", "webp"]).optional(),
  photoWallGridColumns: z.number().int().min(0).max(12).optional(),
  photoWallAnimate: z.boolean().optional(),
  photoWallKenBurns: z.boolean().optional(),
  videoWallHorizontalItems: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(80),
        url: z.string().trim().url().max(1000),
        title: z.string().trim().max(120),
      }),
    )
    .max(200)
    .optional(),
  videoWallHorizontalPosterUrl: z.string().trim().max(1000).optional(),
  videoWallTileCoverUrl: z.string().trim().max(1000).optional(),
  videoWallProjectorShowHorizontal: z.boolean().optional(),
  videoWallProjectorShowVertical: z.boolean().optional(),
  videoWallProjectorMaxVideos: z.number().int().min(1).max(40).optional(),
  videoWallProjectorActiveSeconds: z.number().int().min(2).max(120).optional(),
  videoWallProjectorFreezeSeconds: z.number().int().min(0).max(600).optional(),
  videoWallVerticalItems: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(80),
        url: z.string().trim().url().max(1000),
        title: z.string().trim().max(120),
      }),
    )
    .max(200)
    .optional(),
  videoWallVerticalPosterUrl: z.string().trim().max(1000).optional(),
  reportTitle: z.string().trim().max(120).optional(),
  reportModules: z
    .array(
      z.enum([
        "event_header",
        "participation_summary",
        "quiz_results",
        "vote_results",
        "reactions_summary",
        "feedback_summary",
        "randomizer_summary",
        "speaker_questions_summary",
        "banners_summary",
      ]),
    )
    .max(20)
    .optional(),
  reportVoteQuestionIds: z.array(z.string().trim().min(1).max(80)).max(400).optional(),
  reportQuizQuestionIds: z.array(z.string().trim().min(1).max(80)).max(400).optional(),
  reportQuizSubQuizIds: z.array(z.string().trim().min(1).max(80)).max(400).optional(),
  reportSubQuizHideParticipantTableIds: z
    .array(z.string().trim().min(1).max(80))
    .max(400)
    .optional(),
  reportRandomizerRunIds: z
    .array(z.string().regex(/^(history:\d{1,4}|current)$/))
    .max(200)
    .optional(),
  reportReactionsWidgetIds: z.array(z.string().trim().min(1).max(80)).max(200).optional(),
  reportSpeakerQuestionIds: z.array(z.string().trim().min(1).max(80)).max(400).optional(),
  reportFeedbackFormIds: z.array(z.string().trim().min(1).max(80)).max(200).optional(),
  reportPublished: z.boolean().optional(),
  brandPrimaryColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  brandAccentColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  brandSurfaceColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  brandTextColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  brandInputTextColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  brandFontFamily: z.string().trim().max(200).optional(),
  brandFontUrl: optionalClientAssetUrlSchema,
  brandFontUrls: z.array(optionalClientAssetUrlSchema).max(30).optional(),
  projectorQuestionFontFamily: z.string().trim().max(200).optional(),
  projectorQuestionFontUrl: optionalClientAssetUrlSchema,
  projectorQuestionFontUrls: z.array(optionalClientAssetUrlSchema).max(30).optional(),
  brandLogoUrl: optionalClientAssetUrlSchema,
  brandPlayerBackgroundImageUrl: optionalClientAssetUrlSchema,
  brandPlayerBackgroundAnchor: z.enum(["top", "center", "bottom"]).optional(),
  brandProjectorBackgroundImageUrl: optionalClientAssetUrlSchema,
  brandProjectorBackgroundAnchor: z.enum(["top", "center", "bottom"]).optional(),
  brandBodyBackgroundColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
  brandTheme: z.enum(["default", "meyou"]).optional(),
  appliedEventThemeName: z.string().trim().max(120).optional(),
  appliedEventThemeKey: z
    .string()
    .trim()
    .max(140)
    .regex(/^(default|meyou|custom:[A-Za-z0-9_-]+)$/)
    .optional(),
  /** @deprecated */
  brandBackgroundImageUrl: optionalClientAssetUrlSchema,
});

export const eventThemeNameSchema = z.string().trim().min(1).max(120);

export const createEventThemeSchema = z.object({
  name: eventThemeNameSchema,
  branding: z.record(z.string(), z.unknown()),
});

export const updateEventThemeSchema = z
  .object({
    name: eventThemeNameSchema.optional(),
    branding: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((value) => value.name !== undefined || value.branding !== undefined, {
    message: "At least one of name or branding is required",
  });

export const subscribeSpeakerQuestionsSchema = z.object({
  slug: z.string().min(1),
  viewer: z.enum(["player", "projector", "admin", "moderator"]).optional(),
});

export const createSpeakerQuestionSchema = z.object({
  quizId: z.string().min(1),
  speakerName: z.string().trim().min(1).max(80),
  text: z
    .string()
    .trim()
    .min(3, "Текст вопроса должен быть не короче 3 символов")
    .max(500, "Текст вопроса слишком длинный"),
});

export const speakerQuestionReactSchema = z.object({
  quizId: z.string().min(1),
  speakerQuestionId: z.string().min(1),
  reaction: z.string().trim().min(1).max(16),
});

export const adminSpeakerQuestionStatusSchema = z.object({
  quizId: z.string().min(1),
  speakerQuestionId: z.string().min(1),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
});

export const adminSpeakerQuestionScreenSchema = z.object({
  quizId: z.string().min(1),
  speakerQuestionId: z.string().min(1),
  isOnScreen: z.boolean(),
});

export const adminSpeakerQuestionUserVisibleSchema = z.object({
  quizId: z.string().min(1),
  speakerQuestionId: z.string().min(1),
  isVisibleToUsers: z.boolean(),
});

export const adminSpeakerQuestionModeratorVisibleSchema = z.object({
  quizId: z.string().min(1),
  speakerQuestionId: z.string().min(1),
  isVisibleToModerator: z.boolean(),
});

export const adminSpeakerQuestionUpdateSchema = z.object({
  quizId: z.string().min(1),
  speakerQuestionId: z.string().min(1),
  text: z
    .string()
    .trim()
    .min(3, "Текст вопроса должен быть не короче 3 символов")
    .max(500, "Текст вопроса слишком длинный"),
});

export const speakerQuestionDeleteSchema = z.object({
  quizId: z.string().min(1),
  speakerQuestionId: z.string().min(1),
});

export const adminSpeakerQuestionDeleteSchema = speakerQuestionDeleteSchema;

export const adminSpeakerSettingsSchema = z.object({
  quizId: z.string().min(1),
  enabled: z.boolean().optional(),
  speakers: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  sessions: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(80),
        name: z.string().trim().min(1).max(80),
        speakers: z.array(z.string().trim().min(1).max(80)).max(100),
      }),
    )
    .max(40)
    .optional(),
  activeSpeakerSessionId: z.string().trim().min(1).max(80).nullable().optional(),
  reactions: z.array(z.string().trim().min(1).max(16)).max(12).optional(),
  showAuthorOnScreen: z.boolean().optional(),
  showRecipientOnScreen: z.boolean().optional(),
  showReactionsOnScreen: z.boolean().optional(),
  allowAllSpeakersTarget: z.boolean().optional(),
  moderatorShowAll: z.boolean().optional(),
});

export const activateQuestionSchema = z.object({
  quizId: z.string().min(1),
  subQuizId: z.string().min(1).optional(),
});

export const closeQuestionSchema = z.object({
  quizId: z.string().min(1),
  questionId: z.string().min(1),
});

export const toggleQuestionSchema = z.object({
  quizId: z.string().min(1),
  questionId: z.string().min(1),
  enabled: z.boolean(),
});

export const finishQuizSchema = z.object({
  quizId: z.string().min(1),
});

export const refreshQuizStateSchema = z.object({
  quizId: z.string().min(1),
});

export const startReactionSessionSchema = z.object({
  quizId: z.string().min(1),
  durationSec: z.number().int().min(10).max(86400),
  reactions: z.array(z.string().trim().min(1).max(16)).min(1).max(12).optional(),
});

export const stopReactionSessionSchema = z.object({
  quizId: z.string().min(1),
});

export const resetReactionWidgetSchema = z.object({
  quizId: z.string().min(1),
  widgetId: z.string().trim().min(1).max(120),
});

export const toggleReactionSchema = z.object({
  quizId: z.string().min(1),
  reactionType: z.string().trim().min(1).max(16),
});

export const bannerClickSchema = z.object({
  quizId: z.string().min(1),
  bannerId: z.string().trim().min(1).max(80),
});

const feedbackScaleOptionSchema = z.string().trim().min(1).max(120);

export const feedbackScaleSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    label: z.string().trim().min(1).max(200),
    options: z.array(feedbackScaleOptionSchema).min(2).max(10),
    selection: z.enum(["single", "multi"]).optional().default("single"),
    maxAnswers: z.preprocess(
      (value) => (value === null || value === "" ? undefined : value),
      z.coerce.number().int().min(1).max(10).optional(),
    ),
  })
  .superRefine((value, ctx) => {
    if (value.selection !== "multi") return;
    const optionCount = value.options.length;
    const maxAnswers = value.maxAnswers ?? optionCount;
    if (maxAnswers < 2 || maxAnswers > optionCount) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Для нескольких ответов укажите лимит от 2 до ${optionCount}`,
        path: ["maxAnswers"],
      });
    }
  });

export const feedbackOpenFieldSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(200),
  placeholder: z.string().trim().max(300).optional().default(""),
});

export const upsertFeedbackFormSchema = z.object({
  title: z.string().trim().min(1).max(200),
  scales: z.array(feedbackScaleSchema).min(1).max(10),
  openFields: z.array(feedbackOpenFieldSchema).max(10).optional().default([]),
  commentEnabled: z.boolean().optional(),
  commentPlaceholder: z.string().trim().max(300).optional(),
});

export const feedbackFormActionSchema = z.object({
  quizId: z.string().min(1),
  formId: z.string().min(1),
});

export const feedbackScaleCountOverrideSchema = z.object({
  quizId: z.string().min(1),
  formId: z.string().min(1),
  scaleId: z.string().trim().min(1).max(80),
  optionIndex: z.number().int().min(0).max(9),
  count: z.number().int().min(0).max(1_000_000),
});

export const feedbackScaleCountOverrideClearSchema = z.object({
  quizId: z.string().min(1),
  formId: z.string().min(1),
  scaleId: z.string().trim().min(1).max(80),
  optionIndex: z.number().int().min(0).max(9),
});

export const feedbackInjectedResponseAddSchema = z.object({
  quizId: z.string().min(1),
  formId: z.string().min(1),
  nickname: z.string().trim().min(1).max(80),
  openFieldAnswers: z.record(z.string().trim().min(1).max(80), z.string().trim().max(2000)),
});

export const feedbackInjectedResponseRemoveSchema = z.object({
  quizId: z.string().min(1),
  formId: z.string().min(1),
  injectedId: z.string().trim().min(1).max(80),
});

export const feedbackQuizIdSchema = z.object({
  quizId: z.string().min(1),
});

export const submitFeedbackSchema = z.object({
  quizId: z.string().min(1),
  scaleAnswers: z.record(
    z.string().trim().min(1).max(80),
    z.union([
      z.number().int().min(0).max(9),
      z.array(z.number().int().min(0).max(9)).min(1).max(10),
    ]),
  ),
  openFieldAnswers: z
    .record(z.string().trim().min(1).max(80), z.string().trim().max(2000))
    .optional(),
  comment: z.string().trim().max(2000).optional(),
});

/** Закрыть все вопросы сабквиза и убрать активный вопрос с экрана (финальный экран у игроков через state без FINISHED комнаты). */
export const closeSubQuizSchema = z.object({
  quizId: z.string().min(1),
  subQuizId: z.string().min(1),
});

export const startSubQuizAutoSchema = z.object({
  quizId: z.string().min(1),
  subQuizId: z.string().min(1),
});

const tagCloudQuestionManualSchema = z.object({
  hiddenTagTexts: z.array(z.string().min(1).max(120)).max(300),
  injectedTagWords: z
    .array(
      z.object({
        text: z.string().min(1).max(120),
        count: z.number().int().min(1).max(100000),
      }),
    )
    .max(300),
  tagCountOverrides: z
    .array(
      z.object({
        text: z.string().min(1).max(120),
        count: z.number().int().min(0).max(100000),
      }),
    )
    .max(300),
  optionVoteCountOverrides: z
    .array(
      z.object({
        text: z.string().min(1).max(80),
        count: z.number().int().min(-100000).max(100000),
        mode: z.enum(["absolute", "delta"]).optional(),
      }),
    )
    .max(100),
});

export const patchTagCloudManualSchema = z.object({
  tagCloudManualByQuestionId: z
    .record(z.string().min(1).max(80), tagCloudQuestionManualSchema)
    .refine((value) => Object.keys(value).length > 0, {
      message: "tagCloudManualByQuestionId must not be empty",
    }),
});
