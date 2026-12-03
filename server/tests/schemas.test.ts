import { describe, expect, it } from "vitest";
import {
  adminAuthSchema,
  joinQuizSchema,
  replaceRoomContentSchema,
  setPublicViewSchema,
  submitAnswerSchema,
  upsertFeedbackFormSchema,
} from "../src/schemas.js";

const baseQuestion = {
  text: "",
  type: "single" as const,
  points: 1,
  options: [
    { text: "", isCorrect: true, imageUrl: "/media/a.png" },
    { text: "B", isCorrect: false },
  ],
};

describe("replaceRoomContentSchema question images", () => {
  it("accepts question with image only", () => {
    const parsed = replaceRoomContentSchema.safeParse({
      subQuizzes: [
        {
          title: "Квиз",
          sortOrder: 0,
          questions: [
            {
              ...baseQuestion,
              imageUrl: "/media/q.png",
              options: [
                { text: "A", isCorrect: true },
                { text: "B", isCorrect: false },
              ],
            },
          ],
        },
      ],
      standaloneQuestions: [],
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts option with image only", () => {
    const parsed = replaceRoomContentSchema.safeParse({
      subQuizzes: [
        {
          title: "Квиз",
          sortOrder: 0,
          questions: [
            {
              text: "Выберите",
              type: "single",
              points: 1,
              options: [
                { text: "", isCorrect: true, imageUrl: "/media/a.png" },
                { text: "", isCorrect: false, imageUrl: "/media/b.png" },
              ],
            },
          ],
        },
      ],
      standaloneQuestions: [],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects question without text and image", () => {
    const parsed = replaceRoomContentSchema.safeParse({
      subQuizzes: [
        {
          title: "Квиз",
          sortOrder: 0,
          questions: [
            {
              text: "",
              type: "single",
              points: 1,
              options: [
                { text: "A", isCorrect: true },
                { text: "B", isCorrect: false },
              ],
            },
          ],
        },
      ],
      standaloneQuestions: [],
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects tag_cloud option images", () => {
    const parsed = replaceRoomContentSchema.safeParse({
      subQuizzes: [
        {
          title: "Квиз",
          sortOrder: 0,
          questions: [
            {
              text: "Теги",
              type: "tag_cloud",
              points: 1,
              maxAnswers: 3,
              options: [{ text: "синий", isCorrect: true, imageUrl: "/media/x.png" }],
            },
          ],
        },
      ],
      standaloneQuestions: [],
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects invalid asset URL", () => {
    const parsed = replaceRoomContentSchema.safeParse({
      subQuizzes: [
        {
          title: "Квиз",
          sortOrder: 0,
          questions: [
            {
              text: "Q",
              type: "single",
              points: 1,
              imageUrl: "javascript:alert(1)",
              options: [
                { text: "A", isCorrect: true },
                { text: "B", isCorrect: false },
              ],
            },
          ],
        },
      ],
      standaloneQuestions: [],
    });
    expect(parsed.success).toBe(false);
  });
});

describe("replaceRoomContentSchema temperature", () => {
  const validTemperature = {
    text: "Насколько вам понравилось?",
    type: "temperature" as const,
    points: 1,
    options: [
      { text: "Холодно", isCorrect: false, weight: 25 },
      { text: "Тепло", isCorrect: false, weight: 75 },
    ],
  };

  it("accepts valid temperature question with weights", () => {
    const parsed = replaceRoomContentSchema.safeParse({
      subQuizzes: [],
      standaloneQuestions: [validTemperature],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects temperature option without weight", () => {
    const parsed = replaceRoomContentSchema.safeParse({
      subQuizzes: [],
      standaloneQuestions: [
        {
          ...validTemperature,
          options: [
            { text: "A", isCorrect: false, weight: 25 },
            { text: "B", isCorrect: false },
          ],
        },
      ],
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects weight above 100", () => {
    const parsed = replaceRoomContentSchema.safeParse({
      subQuizzes: [],
      standaloneQuestions: [
        {
          ...validTemperature,
          options: [
            { text: "A", isCorrect: false, weight: 25 },
            { text: "B", isCorrect: false, weight: 101 },
          ],
        },
      ],
    });
    expect(parsed.success).toBe(false);
  });
});

describe("joinQuizSchema", () => {
  it("accepts valid join payload", () => {
    const parsed = joinQuizSchema.safeParse({
      slug: "demo",
      nickname: "Player",
      deviceId: "device-1",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects empty nickname", () => {
    expect(joinQuizSchema.safeParse({ slug: "demo", nickname: "", deviceId: "d1" }).success).toBe(
      false,
    );
  });
});

describe("submitAnswerSchema", () => {
  it("accepts single option answer", () => {
    expect(
      submitAnswerSchema.safeParse({
        quizId: "q1",
        questionId: "question-1",
        optionIds: ["opt-1"],
      }).success,
    ).toBe(true);
  });

  it("accepts ranking and tag cloud payloads", () => {
    expect(
      submitAnswerSchema.safeParse({
        quizId: "q1",
        questionId: "question-1",
        rankedOptionIds: ["a", "b", "c"],
      }).success,
    ).toBe(true);
    expect(
      submitAnswerSchema.safeParse({
        quizId: "q1",
        questionId: "question-1",
        tagAnswers: ["синий", "голубой"],
      }).success,
    ).toBe(true);
  });

  it("rejects too many tag answers", () => {
    expect(
      submitAnswerSchema.safeParse({
        quizId: "q1",
        questionId: "question-1",
        tagAnswers: ["1", "2", "3", "4", "5", "6"],
      }).success,
    ).toBe(false);
  });
});

describe("adminAuthSchema", () => {
  it("requires login and password", () => {
    expect(adminAuthSchema.safeParse({ login: "admin", password: "secret" }).success).toBe(true);
    expect(adminAuthSchema.safeParse({ login: "", password: "x" }).success).toBe(false);
  });
});

describe("replaceRoomContentSchema ranking", () => {
  it("rejects ranking with fewer than three options", () => {
    const parsed = replaceRoomContentSchema.safeParse({
      subQuizzes: [],
      standaloneQuestions: [
        {
          text: "Rank",
          type: "ranking",
          points: 1,
          options: [
            { text: "A", isCorrect: false },
            { text: "B", isCorrect: false },
          ],
        },
      ],
    });
    expect(parsed.success).toBe(false);
  });
});

describe("replaceRoomContentSchema geo poll", () => {
  it("accepts geo poll with dictionary and empty options", () => {
    const parsed = replaceRoomContentSchema.safeParse({
      subQuizzes: [],
      standaloneQuestions: [
        {
          text: "Откуда вы?",
          type: "single",
          points: 1,
          scoringMode: "poll",
          geoPollDictionary: "world_cities",
          options: [],
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects geo poll on non-single type", () => {
    const parsed = replaceRoomContentSchema.safeParse({
      subQuizzes: [],
      standaloneQuestions: [
        {
          text: "Откуда вы?",
          type: "multi",
          points: 1,
          scoringMode: "poll",
          geoPollDictionary: "world_cities",
          options: [],
        },
      ],
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects geo poll and debates inside sub-quizzes", () => {
    const geoInQuiz = replaceRoomContentSchema.safeParse({
      subQuizzes: [
        {
          title: "Квиз",
          questions: [
            {
              text: "Откуда вы?",
              type: "single",
              points: 1,
              scoringMode: "quiz",
              geoPollDictionary: "world_cities",
              options: [],
            },
          ],
        },
      ],
      standaloneQuestions: [],
    });
    expect(geoInQuiz.success).toBe(false);

    const debateInQuiz = replaceRoomContentSchema.safeParse({
      subQuizzes: [
        {
          title: "Квиз",
          questions: [
            {
              text: "Тезис",
              type: "single",
              points: 1,
              scoringMode: "quiz",
              projectorDebateLayout: true,
              debateSeriesId: "dbs_1",
              options: [
                { text: "A", isCorrect: false },
                { text: "B", isCorrect: false },
              ],
            },
          ],
        },
      ],
      standaloneQuestions: [],
    });
    expect(debateInQuiz.success).toBe(false);
  });

  it("rejects temperature inside sub-quizzes", () => {
    const parsed = replaceRoomContentSchema.safeParse({
      subQuizzes: [
        {
          title: "Квиз",
          questions: [
            {
              text: "Насколько вам понравилось?",
              type: "temperature",
              points: 1,
              options: [
                { text: "Холодно", isCorrect: false, weight: 25 },
                { text: "Тепло", isCorrect: false, weight: 75 },
              ],
            },
          ],
        },
      ],
      standaloneQuestions: [],
    });
    expect(parsed.success).toBe(false);
  });
});

describe("replaceRoomContentSchema fact", () => {
  const validFact = {
    text: "Настоящая фотография?",
    type: "fact" as const,
    points: 1,
    factProjectorOrientation: "vertical" as const,
    options: [
      { text: "Реальность", isCorrect: false },
      { text: "Фейк", isCorrect: false },
    ],
  };

  it("accepts valid fact question with two options", () => {
    const parsed = replaceRoomContentSchema.safeParse({
      subQuizzes: [],
      standaloneQuestions: [validFact],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects fact with not exactly two options", () => {
    const parsed = replaceRoomContentSchema.safeParse({
      subQuizzes: [],
      standaloneQuestions: [
        {
          ...validFact,
          options: [{ text: "Только один", isCorrect: false }],
        },
      ],
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects fact inside sub-quizzes", () => {
    const parsed = replaceRoomContentSchema.safeParse({
      subQuizzes: [
        {
          title: "Квиз",
          questions: [validFact],
        },
      ],
      standaloneQuestions: [],
    });
    expect(parsed.success).toBe(false);
  });
});

describe("upsertFeedbackFormSchema multi scales", () => {
  it("accepts multi question with option texts up to 120 chars", () => {
    const option = "Цифровая трансформация и новые технологии на практике";
    expect(option.length).toBeGreaterThan(40);
    expect(option.length).toBeLessThanOrEqual(120);
    const parsed = upsertFeedbackFormSchema.safeParse({
      title: "Обратная связь",
      scales: [
        {
          id: "s1",
          label: "Что интересно?",
          selection: "multi",
          maxAnswers: 2,
          options: [option, "Другое"],
        },
      ],
      openFields: [],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects empty maxAnswers null after preprocess as unlimited multi", () => {
    const parsed = upsertFeedbackFormSchema.safeParse({
      title: "Обратная связь",
      scales: [
        {
          id: "s1",
          label: "Что интересно?",
          selection: "multi",
          maxAnswers: null,
          options: ["A", "B", "C"],
        },
      ],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.scales[0]?.maxAnswers).toBeUndefined();
    }
  });
});

describe("setPublicViewSchema playerTilesGridColumns", () => {
  it("accepts 2 and 3", () => {
    expect(setPublicViewSchema.safeParse({ quizId: "q1", playerTilesGridColumns: 2 }).success).toBe(
      true,
    );
    expect(setPublicViewSchema.safeParse({ quizId: "q1", playerTilesGridColumns: 3 }).success).toBe(
      true,
    );
  });

  it("rejects other values", () => {
    expect(setPublicViewSchema.safeParse({ quizId: "q1", playerTilesGridColumns: 4 }).success).toBe(
      false,
    );
    expect(setPublicViewSchema.safeParse({ quizId: "q1", playerTilesGridColumns: 1 }).success).toBe(
      false,
    );
  });
});

describe("setPublicViewSchema networkingJoinForm", () => {
  it("keeps join form mode/fields/copy in parsed payload", () => {
    const parsed = setPublicViewSchema.parse({
      quizId: "q1",
      networkingJoinFormMode: "pharma",
      networkingJoinFormFields: {
        company: true,
        offers: false,
        seeking: false,
        phone: false,
        email: false,
        companyRequired: false,
        offersRequired: false,
        seekingRequired: false,
        phoneRequired: false,
        emailRequired: false,
      },
      networkingJoinFormCopy: {
        offersLabel: "Чем полезен",
        seekingLabel: "Что ищу",
        offersPlaceholder: "",
        seekingPlaceholder: "",
        privacyPolicyUrl: "https://example.com/privacy",
      },
    });
    expect(parsed.networkingJoinFormMode).toBe("pharma");
    expect(parsed.networkingJoinFormFields?.company).toBe(true);
    expect(parsed.networkingJoinFormCopy?.privacyPolicyUrl).toBe("https://example.com/privacy");
  });

  it("rejects unknown join form mode", () => {
    expect(
      setPublicViewSchema.safeParse({ quizId: "q1", networkingJoinFormMode: "bogus" }).success,
    ).toBe(false);
  });
});
