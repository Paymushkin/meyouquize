import { Box, Card, CardContent, Container, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { ProjectorLeaderboardTable } from "../components/projector/ProjectorLeaderboardTable";
import { ProjectorJoinQrBlock } from "../components/projector/ProjectorJoinQrBlock";
import { ProjectorJoinQrOverlay } from "../components/projector/ProjectorJoinQrOverlay";
import { ProjectorQuestionSection } from "../components/projector/ProjectorQuestionSection";
import { ProjectorDebateCompareSection } from "../components/projector/ProjectorDebateCompareSection";
import { ProjectorRandomizerSection } from "../components/projector/ProjectorRandomizerSection";
import { ProjectorPhotoWallSection } from "../components/projector/ProjectorPhotoWallSection";
import { ProjectorVideoWallSection } from "../components/projector/ProjectorVideoWallSection";
import { ProjectorNetworkingProfileSection } from "../components/projector/ProjectorNetworkingProfileSection";
import { ProjectorNetworkingStatsSection } from "../components/projector/ProjectorNetworkingStatsSection";
import { ProjectorJoinQrTimelineSection } from "../components/projector/ProjectorJoinQrTimelineSection";
import { useResultsProjectorSession } from "../hooks/useResultsProjectorSession";
import { useProjectorJoinQr } from "../hooks/useProjectorJoinQr";
import { ProjectorViewportBackground } from "../components/projector/ProjectorViewportBackground";
import { resolveGeoPollProjectorBackground } from "../features/projectorPage/resolveGeoPollProjectorBackground";
import { useBrandFont } from "../hooks/useBrandFont";
import { useEventFavicon } from "../hooks/useEventFavicon";
import { resolveClientAssetUrl } from "../utils/resolveClientAssetUrl";

type ReactionBurst = {
  id: string;
  emoji: string;
  bornAtMs: number;
  durationMs: number;
  sizePx: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  swayAmpPx: number;
  swayFreq: number;
  phase: number;
};

const DEFAULT_REACTIONS = ["👍", "👏", "🔥", "🤔"] as const;

/** Горизонтальные отступы контента вопроса на проекторе (голосование, облако тегов). */
const PROJECTOR_QUESTION_CONTENT_PX = { xs: 3, sm: 5, md: 8, lg: 10, xl: 12 } as const;

import { speakerTargetLabelForAudience } from "./results/speakerTargetLabel";
export function ResultsPage() {
  const { slug = "" } = useParams();
  const p = useResultsProjectorSession(slug);
  const [reactionBursts, setReactionBursts] = useState<ReactionBurst[]>([]);
  const [nowMs, setNowMs] = useState(0);
  const prevCountsRef = useRef<Record<string, number>>({});
  const initializedReactionSessionIdRef = useRef<string | null>(null);

  const {
    hasInitialPublicView,
    quizTitle,
    view,
    resultsAnimationTick,
    leadersShown,
    winnersRowsCount,
    showEventTitleScreen,
    selectedQuestion,
    debateCompareBaselineQuestion,
    debateCompareFinalQuestion,
    debateSeriesRounds,
    fullScreenCloud,
    fullScreenContainer,
    barQuestionCentered,
    showProjectorWinnersHero,
    isTagCloudQuestion,
    isGeoPollQuestion,
    firstCorrectWinnersShown,
    speakerQuestions,
    reactionSession,
  } = p;
  const geoPollFullBleed =
    view.mode === "question" && isGeoPollQuestion && !showProjectorWinnersHero;
  const projectorReactionWidget = useMemo(() => {
    const widgets = view.reactionsWidgets ?? [];
    if (widgets.length === 0) return undefined;
    const overlay = view.reactionsOverlayText?.trim() ?? "";
    if (overlay) {
      const byTitle = widgets.find((widget) => widget.title.trim() === overlay);
      if (byTitle) return byTitle;
    }
    if (reactionSession?.reactions?.length) {
      const signature = reactionSession.reactions.join("||");
      return widgets.find((widget) => widget.reactions.join("||") === signature);
    }
    return undefined;
  }, [reactionSession?.reactions, view.reactionsOverlayText, view.reactionsWidgets]);

  const reactionList = useMemo(() => {
    if (reactionSession?.isActive && reactionSession.reactions?.length) {
      return reactionSession.reactions;
    }
    if (projectorReactionWidget?.reactions?.length) {
      return projectorReactionWidget.reactions;
    }
    if (reactionSession?.reactions?.length) return reactionSession.reactions;
    return [...DEFAULT_REACTIONS];
  }, [projectorReactionWidget?.reactions, reactionSession?.isActive, reactionSession?.reactions]);

  const projectorReactionCounts = useMemo(() => {
    if (reactionSession?.isActive) return reactionSession.counts;
    if (!projectorReactionWidget) return reactionSession?.counts ?? {};
    const row = (view.reactionsWidgetStats ?? []).find(
      (item) => item.widgetId === projectorReactionWidget.id,
    );
    return row?.counts ?? {};
  }, [
    projectorReactionWidget,
    reactionSession?.counts,
    reactionSession?.isActive,
    view.reactionsWidgetStats,
  ]);

  useEffect(() => {
    const zoom = view.projectorBrowserZoom;
    const html = document.documentElement;
    const body = document.body;
    const root = document.getElementById("root");

    // Имитация Ctrl+/−: zoom на body.
    // Ширина/высота 100/zoom → после zoom визуально ровно экран, без выхода за края.
    const viewportWidth = `${100 / zoom}vw`;
    const viewportHeight = `${100 / zoom}vh`;
    body.style.setProperty("zoom", String(zoom));
    body.style.width = viewportWidth;
    body.style.maxWidth = viewportWidth;
    body.style.height = viewportHeight;
    body.style.minHeight = viewportHeight;
    body.style.maxHeight = viewportHeight;
    body.style.display = "flex";
    body.style.flexDirection = "column";
    body.style.justifyContent = "center";
    body.style.alignItems = "center";
    body.style.boxSizing = "border-box";
    body.style.overflow = "hidden";
    body.style.margin = "0";
    html.style.width = "100%";
    html.style.height = "100%";
    html.style.overflow = "hidden";
    if (root) {
      root.style.width = "100%";
      root.style.height = "100%";
      root.style.maxWidth = "100%";
      root.style.maxHeight = "100%";
      root.style.overflow = "hidden";
      root.style.boxSizing = "border-box";
      root.style.flex = "1 1 auto";
    }

    return () => {
      body.style.removeProperty("zoom");
      body.style.removeProperty("width");
      body.style.removeProperty("max-width");
      body.style.removeProperty("height");
      body.style.removeProperty("min-height");
      body.style.removeProperty("max-height");
      body.style.removeProperty("display");
      body.style.removeProperty("flex-direction");
      body.style.removeProperty("justify-content");
      body.style.removeProperty("align-items");
      body.style.removeProperty("box-sizing");
      body.style.removeProperty("overflow");
      body.style.removeProperty("margin");
      html.style.removeProperty("width");
      html.style.removeProperty("height");
      html.style.removeProperty("overflow");
      if (root) {
        root.style.removeProperty("width");
        root.style.removeProperty("height");
        root.style.removeProperty("max-width");
        root.style.removeProperty("max-height");
        root.style.removeProperty("overflow");
        root.style.removeProperty("box-sizing");
        root.style.removeProperty("flex");
      }
    };
  }, [view.projectorBrowserZoom]);

  useEffect(() => {
    if (!reactionSession?.isActive) {
      prevCountsRef.current = {};
      initializedReactionSessionIdRef.current = null;
      setReactionBursts([]);
      return;
    }
    if (initializedReactionSessionIdRef.current !== reactionSession.id) {
      const seeded: Record<string, number> = {};
      for (const reaction of reactionList) {
        seeded[reaction] = reactionSession.counts[reaction] ?? 0;
      }
      prevCountsRef.current = seeded;
      initializedReactionSessionIdRef.current = reactionSession.id;
      return;
    }
    const prev = prevCountsRef.current;
    const next = reactionSession.counts;
    const burstRows: Array<{ emoji: string; count: number }> = reactionList.map((reaction) => ({
      emoji: reaction,
      count: Math.min(Math.max(0, (next[reaction] ?? 0) - (prev[reaction] ?? 0)), 6),
    }));
    const nextPrev: Record<string, number> = {};
    for (const reaction of reactionList) {
      nextPrev[reaction] = next[reaction] ?? 0;
    }
    prevCountsRef.current = nextPrev;
    const nextBursts: ReactionBurst[] = [];
    const viewportW = typeof window !== "undefined" ? window.innerWidth : 1280;
    const viewportH = typeof window !== "undefined" ? window.innerHeight : 720;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    burstRows.forEach((row) => {
      for (let i = 0; i < row.count; i += 1) {
        const startX = Math.floor(Math.random() * viewportW);
        const startY = viewportH + 24 + Math.floor(Math.random() * 24);
        const driftX = (Math.random() < 0.5 ? -1 : 1) * (60 + Math.floor(Math.random() * 260));
        const endX = Math.max(24, Math.min(viewportW - 24, startX + driftX));
        const endY = -80 - Math.floor(Math.random() * 140);
        nextBursts.push({
          id: `${Date.now()}_${row.emoji}_${i}_${Math.random().toString(36).slice(2, 7)}`,
          emoji: row.emoji,
          bornAtMs: now + Math.random() * 180,
          durationMs: 4200 + Math.floor(Math.random() * 2600),
          sizePx: 44 + Math.floor(Math.random() * 28),
          startX,
          startY,
          endX,
          endY,
          swayAmpPx: 18 + Math.floor(Math.random() * 36),
          swayFreq: 0.8 + Math.random() * 1.2,
          phase: Math.random() * Math.PI * 2,
        });
      }
    });
    if (nextBursts.length > 0) {
      setReactionBursts((prevBursts) => [...prevBursts, ...nextBursts]);
    }
  }, [reactionSession, reactionList]);

  useEffect(() => {
    if (reactionBursts.length === 0) return;
    let rafId = 0;
    const tick = () => {
      setNowMs(typeof performance !== "undefined" ? performance.now() : Date.now());
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [reactionBursts.length]);

  useEffect(() => {
    if (reactionBursts.length === 0) return;
    setReactionBursts((prev) => prev.filter((b) => nowMs - b.bornAtMs < b.durationMs));
  }, [nowMs, reactionBursts.length]);

  const containerContentMaxPx = view.projectorContentMaxWidthPx;
  const isFullScreenWidgetMode =
    view.mode === "leaderboard" ||
    view.mode === "speaker_questions" ||
    view.mode === "reactions" ||
    view.mode === "randomizer" ||
    view.mode === "photo_wall" ||
    view.mode === "video_wall" ||
    view.mode === "networking_profiles" ||
    view.mode === "networking_stats" ||
    view.mode === "networking_incomplete" ||
    view.mode === "join_qr";
  const brandProjectorBackgroundImageUrl = view.brandProjectorBackgroundImageUrl?.trim()
    ? resolveClientAssetUrl(view.brandProjectorBackgroundImageUrl)
    : undefined;
  const geoPollProjectorBackground = resolveGeoPollProjectorBackground({
    isGeoPollFullBleed: geoPollFullBleed,
    geoPollScreenBackground: view.geoPollScreenBackground,
    projectorBackground: view.projectorBackground,
    brandProjectorBackgroundImageUrl,
  });
  const brandFontUrl = view.brandFontUrl?.trim()
    ? resolveClientAssetUrl(view.brandFontUrl)
    : undefined;
  const brandFontUrls = (view.brandFontUrls ?? [])
    .map((url) => resolveClientAssetUrl(url))
    .filter((url): url is string => Boolean(url));
  const projectorQuestionFontUrl = view.projectorQuestionFontUrl?.trim()
    ? resolveClientAssetUrl(view.projectorQuestionFontUrl)
    : undefined;
  const projectorQuestionFontUrls = (view.projectorQuestionFontUrls ?? [])
    .map((url) => resolveClientAssetUrl(url))
    .filter((url): url is string => Boolean(url));
  const brandLogoUrl = view.brandLogoUrl?.trim()
    ? resolveClientAssetUrl(view.brandLogoUrl)
    : undefined;
  useBrandFont(
    view.brandFontFamily,
    brandFontUrl,
    brandFontUrls.length > 0 ? brandFontUrls : undefined,
  );
  useBrandFont(
    view.projectorQuestionFontFamily,
    projectorQuestionFontUrl,
    projectorQuestionFontUrls.length > 0 ? projectorQuestionFontUrls : undefined,
  );
  useEventFavicon(brandLogoUrl);
  const screenSpeakerQuestions = (speakerQuestions?.items ?? [])
    .filter((item) => item.isOnScreen)
    .slice(0, 10);
  const { showJoinQrBlock, showJoinQrOverlay, joinQrDataUrl, joinQrOverlayDataUrl } =
    useProjectorJoinQr({
      slug,
      showEventTitleScreen,
      projectorJoinQrBlockVisible: view.projectorJoinQrVisible,
      // Отдельный шаг join_qr — свой fullscreen-блок, overlay не дублируем.
      projectorJoinQrOverlayVisible:
        view.mode === "join_qr" ? false : view.projectorJoinQrOverlayVisible,
      overlaySizePx: view.projectorJoinQrOverlaySizePx,
    });

  if (!hasInitialPublicView) {
    return (
      <Container
        maxWidth={false}
        disableGutters
        sx={{
          minHeight: "100%",
          height: "100%",
          width: "100%",
          bgcolor: "#000",
        }}
      />
    );
  }

  return (
    <>
      <ProjectorViewportBackground
        backgroundColor={geoPollProjectorBackground.backgroundColor}
        backgroundImageUrl={geoPollProjectorBackground.backgroundImageUrl}
        backgroundAnchor={view.brandProjectorBackgroundAnchor}
        contentZoom={view.projectorBrowserZoom}
      />
      {showJoinQrOverlay && joinQrOverlayDataUrl ? (
        <ProjectorJoinQrOverlay
          qrDataUrl={joinQrOverlayDataUrl}
          sizePx={view.projectorJoinQrOverlaySizePx}
          insetVerticalPx={view.projectorJoinQrOverlayInsetVerticalPx}
          insetHorizontalPx={view.projectorJoinQrOverlayInsetHorizontalPx}
          corner={view.projectorJoinQrOverlayCorner}
        />
      ) : null}
      <Container
        maxWidth={false}
        disableGutters={fullScreenContainer || isFullScreenWidgetMode}
        sx={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          height: "100%",
          maxWidth: "100%",
          maxHeight: "100%",
          minHeight: "100%",
          overflow: "hidden",
          boxSizing: "border-box",
          backgroundColor: "transparent",
          backgroundImage: "none",
          fontFamily: view.brandFontFamily,
          // Не трогаем заголовок вопроса: у него свой шрифт (projectorQuestionFontFamily).
          "& .MuiTypography-root:not(.mq-projector-question-title), & .MuiButton-root, & .MuiChip-root, & .MuiInputBase-root, & .MuiFormLabel-root":
            {
              fontFamily: view.brandFontFamily,
            },
          "& .mq-projector-question-title": {
            fontFamily:
              view.projectorQuestionFontFamily?.trim() || view.brandFontFamily || undefined,
          },
          ...(showEventTitleScreen
            ? {
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                py: 0,
                px: 0,
                mx: 0,
              }
            : fullScreenCloud || barQuestionCentered
              ? {
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  justifyContent: fullScreenCloud ? "flex-start" : "center",
                  py: 0,
                  px: PROJECTOR_QUESTION_CONTENT_PX,
                  width: "100%",
                  maxWidth: containerContentMaxPx,
                  mx: "auto",
                }
              : view.mode === "randomizer"
                ? {
                    py: 0,
                    px: 0,
                    mx: 0,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "stretch",
                    justifyContent: "center",
                    height: "100%",
                    minHeight: "100%",
                  }
                : isFullScreenWidgetMode
                  ? {
                      py: 0,
                      px: 0,
                      mx: 0,
                    }
                  : {
                      py: 4,
                      ...(!fullScreenContainer
                        ? {
                            maxWidth: containerContentMaxPx,
                            mx: "auto",
                            px: { xs: 2, sm: 3 },
                          }
                        : {}),
                    }),
        }}
      >
        {view.mode === "leaderboard" && leadersShown.length > 0 && (
          <ProjectorLeaderboardTable
            leaders={leadersShown}
            winnersRowsCount={winnersRowsCount}
            fadeKey={resultsAnimationTick}
            maxContentWidth={containerContentMaxPx}
            brandPrimaryColor={view.brandPrimaryColor}
            brandAccentColor={view.brandAccentColor}
            brandTextColor={view.brandTextColor}
          />
        )}
        {showEventTitleScreen && (
          <Stack
            spacing={2}
            sx={{
              minHeight: "100%",
              height: "100%",
              width: "100%",
              maxWidth: "100%",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              px: 2,
              boxSizing: "border-box",
              overflow: "hidden",
            }}
          >
            {!showJoinQrBlock && (
              <Typography
                variant="h2"
                sx={{
                  fontWeight: 800,
                  lineHeight: 1.05,
                  color: "#fff",
                  textShadow: "0 4px 20px rgba(0,0,0,0.28)",
                }}
              >
                {quizTitle}
              </Typography>
            )}
            {view.mode !== "title" && (
              <Typography
                variant="h6"
                sx={{
                  color: "rgba(255,255,255,0.9)",
                  fontWeight: 500,
                  textShadow: "0 2px 10px rgba(0,0,0,0.25)",
                }}
              >
                Ожидание данных для экрана
              </Typography>
            )}
            {showJoinQrBlock && joinQrDataUrl && (
              <ProjectorJoinQrBlock
                text={view.projectorJoinQrText}
                textColor={view.projectorJoinQrTextColor}
                qrDataUrl={joinQrDataUrl}
                maxWidthPx={containerContentMaxPx}
              />
            )}
          </Stack>
        )}
        {view.mode === "debate_compare" &&
          debateCompareBaselineQuestion &&
          debateCompareFinalQuestion && (
            <Box
              sx={{
                width: "100%",
                px: PROJECTOR_QUESTION_CONTENT_PX,
                boxSizing: "border-box",
                flex: 1,
                display: "flex",
                alignItems: "center",
              }}
            >
              <ProjectorDebateCompareSection
                baselineQuestion={debateCompareBaselineQuestion}
                finalQuestion={debateCompareFinalQuestion}
                showVoteCount={view.showVoteCount}
                voteQuestionTextColor={view.voteQuestionTextColor}
                voteOptionTextColor={view.voteOptionTextColor}
                voteProgressTrackColor={view.voteProgressTrackColor}
                voteProgressBarColor={view.voteProgressBarColor}
                brandFontFamily={view.projectorQuestionFontFamily?.trim() || view.brandFontFamily}
              />
            </Box>
          )}
        {(view.mode === "question" || view.mode === "debate_series") &&
          selectedQuestion &&
          (fullScreenCloud && isTagCloudQuestion ? (
            <Box
              sx={{
                flex: 1,
                minHeight: 0,
                width: "100%",
                display: "flex",
                flexDirection: "column",
                boxSizing: "border-box",
                justifyContent: view.questionRevealStage === "options" ? "center" : "flex-start",
              }}
            >
              <ProjectorQuestionSection
                selectedQuestion={selectedQuestion}
                view={
                  view.mode === "debate_series" ? { ...view, questionRevealStage: "results" } : view
                }
                showProjectorWinnersHero={showProjectorWinnersHero}
                fullScreenCloud={fullScreenCloud}
                isTagCloudQuestion={isTagCloudQuestion}
                firstCorrectWinnersShown={firstCorrectWinnersShown}
                debateSeriesRounds={debateSeriesRounds}
              />
            </Box>
          ) : (
            <ProjectorQuestionSection
              selectedQuestion={selectedQuestion}
              view={
                view.mode === "debate_series" ? { ...view, questionRevealStage: "results" } : view
              }
              showProjectorWinnersHero={showProjectorWinnersHero}
              fullScreenCloud={fullScreenCloud}
              isTagCloudQuestion={isTagCloudQuestion}
              firstCorrectWinnersShown={firstCorrectWinnersShown}
              debateSeriesRounds={debateSeriesRounds}
            />
          ))}
        {view.mode === "speaker_questions" && screenSpeakerQuestions.length > 0 && (
          <Stack
            spacing={0}
            sx={{
              py: 4,
              width: "100%",
              maxWidth: "100%",
              minHeight: "100%",
              height: "100%",
              justifyContent: "center",
              alignItems: "center",
              px: { xs: 2, sm: 3 },
              boxSizing: "border-box",
              overflow: "hidden",
            }}
          >
            {screenSpeakerQuestions.map((item, idx, arr) => {
              const recipientLabel = view.speakerQuestionsShowRecipientOnScreen
                ? speakerTargetLabelForAudience(item.speakerName)
                : null;
              return (
                <Fragment key={item.id}>
                  <Card
                    variant="outlined"
                    sx={() => ({
                      width: "100%",
                      maxWidth: 1040,
                      bgcolor: "transparent",
                      backgroundImage: "none",
                      borderColor: "transparent",
                      borderWidth: 0,
                      boxShadow: "none",
                      overflow: "visible",
                      opacity: 0,
                      transform: "translateY(16px) scale(0.985)",
                      animation:
                        "speakerQuestionEnter 560ms cubic-bezier(0.2, 0.8, 0.2, 1) forwards",
                      animationDelay: `${Math.min(idx * 90, 450)}ms`,
                      "@keyframes speakerQuestionEnter": {
                        "0%": { opacity: 0, transform: "translateY(16px) scale(0.985)" },
                        "100%": { opacity: 1, transform: "translateY(0) scale(1)" },
                      },
                    })}
                  >
                    <CardContent
                      sx={{
                        py: 1.25,
                        px: 2.5,
                        minHeight: 140,
                        display: "flex",
                        alignItems: "center",
                        bgcolor: "rgba(0, 0, 0, 0.16)",
                        borderRadius: 2,
                        backdropFilter: "blur(6px)",
                        WebkitBackdropFilter: "blur(6px)",
                      }}
                    >
                      <Stack spacing={1.5} sx={{ width: "100%" }}>
                        <Box
                          sx={{
                            bgcolor: "transparent",
                            color: "#fff",
                            borderRadius: 3,
                            px: 0,
                            py: 0,
                            boxShadow: "none",
                            display: "flex",
                            flexDirection: "column",
                            gap: 1.5,
                          }}
                        >
                          {recipientLabel ? (
                            <Typography
                              variant="body1"
                              sx={{
                                color: "#fff",
                                fontWeight: 700,
                                letterSpacing: 0.2,
                                fontSize: { xs: "1.05rem", md: "1.25rem" },
                                lineHeight: 1.3,
                              }}
                            >
                              {recipientLabel}
                            </Typography>
                          ) : null}
                          <Typography
                            variant="h4"
                            sx={{
                              color: "#fff",
                              fontWeight: 400,
                              lineHeight: 1.14,
                              fontSize: { xs: "1.95rem", md: "2.7rem" },
                              whiteSpace: "pre-line",
                            }}
                          >
                            {item.text}
                          </Typography>
                        </Box>
                        <Stack
                          direction="row"
                          alignItems="center"
                          justifyContent="space-between"
                          sx={{ px: 0.5 }}
                        >
                          {view.speakerQuestionsShowAuthorOnScreen ? (
                            <Typography
                              variant="body1"
                              sx={{
                                opacity: 0.9,
                                color: "#fff",
                                fontSize: { xs: "1rem", md: "1.2rem" },
                                lineHeight: 1.3,
                              }}
                            >
                              от {item.authorNickname}
                            </Typography>
                          ) : (
                            <Box />
                          )}
                          {view.speakerQuestionsShowReactionsOnScreen ? (
                            <Stack
                              direction="row"
                              spacing={0.75}
                              useFlexGap
                              flexWrap="wrap"
                              justifyContent="flex-end"
                            >
                              {Object.entries(item.reactionCounts ?? {})
                                .filter(([, count]) => count > 0)
                                .map(([reaction, count]) => (
                                  <Box
                                    key={`${item.id}_${reaction}`}
                                    sx={{
                                      bgcolor: "transparent",
                                      border: `1px solid ${alpha("#fff", 0.5)}`,
                                      borderRadius: 999,
                                      px: 1,
                                      py: 0.5,
                                    }}
                                  >
                                    <Typography
                                      variant="body2"
                                      sx={{ color: "#fff", fontWeight: 700 }}
                                    >
                                      {reaction} {count}
                                    </Typography>
                                  </Box>
                                ))}
                            </Stack>
                          ) : (
                            <Box />
                          )}
                        </Stack>
                      </Stack>
                    </CardContent>
                  </Card>
                  {idx < arr.length - 1 ? (
                    <Box
                      sx={{
                        width: "100%",
                        height: 1.5,
                        my: 2.5,
                        bgcolor: "rgba(255, 255, 255, 0.25)",
                      }}
                    />
                  ) : null}
                </Fragment>
              );
            })}
          </Stack>
        )}
        {view.mode === "reactions" && (
          <Stack
            spacing={2}
            sx={{
              py: 3,
              width: "100%",
              maxWidth: "100%",
              minHeight: "100%",
              height: "100%",
              position: "relative",
              overflow: "hidden",
              boxSizing: "border-box",
            }}
          >
            {view.reactionsOverlayText?.trim() ? (
              <Box
                sx={{
                  position: "fixed",
                  left: 0,
                  right: 0,
                  top: "50%",
                  transform: "translateY(-50%)",
                  zIndex: 2,
                  pointerEvents: "none",
                  px: 2,
                }}
              >
                <Typography
                  align="center"
                  sx={{
                    fontSize: { xs: "2.6rem", md: "4rem" },
                    fontWeight: 800,
                    lineHeight: 1.1,
                    textShadow: "0 2px 14px rgba(0,0,0,0.35)",
                  }}
                >
                  {view.reactionsOverlayText}
                </Typography>
              </Box>
            ) : null}
            {reactionBursts.map((burst) => {
              const rawT = (nowMs - burst.bornAtMs) / burst.durationMs;
              const t = Math.max(0, Math.min(1, rawT));
              const baseX = burst.startX + (burst.endX - burst.startX) * t;
              const baseY = burst.startY + (burst.endY - burst.startY) * t;
              const sway =
                Math.sin(burst.phase + t * Math.PI * 2 * burst.swayFreq) *
                burst.swayAmpPx *
                (1 - t * 0.2);
              const x = baseX + sway;
              const y = baseY;
              const inFade = t < 0.08 ? t / 0.08 : 1;
              const outFade = t > 0.82 ? (1 - t) / 0.18 : 1;
              const opacity = Math.max(0, Math.min(1, inFade * outFade));
              const scale = 0.88 + t * 0.28;
              const rotateDeg =
                Math.sin(burst.phase * 0.6 + t * Math.PI * 2 * burst.swayFreq * 0.75) * 4;
              return (
                <Box
                  key={burst.id}
                  sx={{
                    position: "fixed",
                    left: 0,
                    top: 0,
                    pointerEvents: "none",
                    zIndex: 3,
                    willChange: "transform, opacity",
                    transform: `translate3d(${x}px, ${y}px, 0) scale(${scale}) rotate(${rotateDeg}deg)`,
                    opacity,
                  }}
                >
                  <Typography
                    component="span"
                    sx={{
                      display: "inline-block",
                      fontSize: `${burst.sizePx}px`,
                      lineHeight: 1,
                      filter: "drop-shadow(0 2px 2px rgba(0,0,0,0.22))",
                    }}
                  >
                    {burst.emoji}
                  </Typography>
                </Box>
              );
            })}
            <Box
              sx={{
                position: "fixed",
                left: 0,
                right: 0,
                bottom: 0,
                pb: { xs: 1.5, sm: 2.25 },
                px: 2,
                zIndex: 4,
                pointerEvents: "none",
              }}
            >
              <Stack
                direction="row"
                spacing={{ xs: 2, sm: 4 }}
                justifyContent="center"
                flexWrap="wrap"
                useFlexGap
              >
                {reactionList.map((reaction) => (
                  <Typography
                    key={reaction}
                    sx={{
                      fontSize: { xs: "2rem", md: "2.5rem" },
                      fontWeight: 700,
                      lineHeight: 1,
                    }}
                  >
                    {reaction} {projectorReactionCounts[reaction] ?? 0}
                  </Typography>
                ))}
              </Stack>
            </Box>
          </Stack>
        )}
        {view.mode === "randomizer" && <ProjectorRandomizerSection view={view} />}
        {view.mode === "photo_wall" && <ProjectorPhotoWallSection view={view} />}
        {view.mode === "video_wall" && <ProjectorVideoWallSection view={view} />}
        {(view.mode === "networking_profiles" || view.mode === "networking_incomplete") && (
          <ProjectorNetworkingProfileSection view={view} />
        )}
        {view.mode === "networking_stats" && <ProjectorNetworkingStatsSection view={view} />}
        {view.mode === "join_qr" && <ProjectorJoinQrTimelineSection view={view} slug={slug} />}
      </Container>
    </>
  );
}
