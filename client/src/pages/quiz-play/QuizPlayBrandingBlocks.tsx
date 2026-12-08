/* eslint-disable react-refresh/only-export-components */
import {
  PHOTO_WALL_TILE_ID,
  PROGRAM_TILE_ID,
  SPEAKER_TILE_ID,
  VIDEO_WALL_TILE_ID,
  NETWORKING_JOIN_PRIVACY_CONSENT_LINK_LABEL,
  NETWORKING_JOIN_PRIVACY_CONSENT_PREFIX,
  contrastingTextOnColor,
  getNetworkingJoinFieldVisibility,
  networkingJoinFieldPlaceholder,
  ruBallLabel,
  type NetworkingJoinFormCopy,
  type NetworkingJoinFormFields,
  type NetworkingJoinFormMode,
  type NetworkingProfileTextFields,
} from "@meyouquize/shared";
import { isQuizResultsTileId } from "../../publicViewContract";
import { PlayerPhotoWallCollageTile } from "../../components/quiz/PlayerPhotoWallCollageTile";
import { PlayerQuizResultsTile } from "../../components/quiz/PlayerQuizResultsTile";
import { PlayerVideoWallCollageTile } from "../../components/quiz/PlayerVideoWallCollageTile";
import type { PlayerQuizResultsTileModel } from "../../features/quizPlay/playerQuizResults";
import {
  playerEventTitleSx,
  playerFullWidthTileLabelSx,
} from "../../features/voteUi/voteQuestionLayout";
import CloseIcon from "@mui/icons-material/Close";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import EventNoteIcon from "@mui/icons-material/EventNote";
import QuestionAnswerIcon from "@mui/icons-material/QuestionAnswer";
import NorthEastIcon from "@mui/icons-material/NorthEast";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  IconButton,
  Link,
  OutlinedInput,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha, type SxProps, type Theme } from "@mui/material/styles";
import { useState, type RefObject } from "react";
import type { QuizState, ReactionType } from "./types";
import { PlayerVisibleResultTileCard } from "../../components/quiz/PlayerVisibleResultTileCard";
import { pcq } from "../../features/quizPlay/playerContainerQuery";
import { buildPlayerTilesGridColumnsSx } from "../../features/quizPlay/playerTilesGridColumns";
import { buildBrandBackground } from "../../features/branding/brandVisual";
import {
  quizPlayConnectionDotColor,
  type QuizPlayConnectionIndicator,
} from "../../features/quizPlay/connectionChip";
import { resolveClientAssetUrl } from "../../utils/resolveClientAssetUrl";
import {
  sanitizeBannerLinkUrl,
  sanitizeClientAssetUrl,
  sanitizeExternalHttpUrl,
} from "../../utils/safeUrls";

type BannerTile = {
  id: string;
  linkUrl: string;
  backgroundUrl: string;
  size: "2x1" | "1x1" | "full";
  visualStyle?: "image" | "tile";
  text?: string;
  backgroundColor?: string;
  textColor?: string;
};

type QuizPlayContainerSxParams = {
  brandFontFamily: string;
  isJoinScreen?: boolean;
  joined?: boolean;
  backgroundColor?: string;
  backgroundImageUrl?: string;
  backgroundAnchor?: import("@meyouquize/shared").BrandBackgroundAnchor;
};

export function buildQuizPlayContainerSx(params: QuizPlayContainerSxParams): SxProps<Theme> {
  const {
    brandFontFamily,
    isJoinScreen = false,
    joined = false,
    backgroundColor,
    backgroundImageUrl,
    backgroundAnchor = "bottom",
  } = params;
  // Join и post-join: скролл страницы в контейнере; фон — отдельный fixed-слой.
  const allowPageScroll = joined || isJoinScreen;
  const normalizedImageUrl = backgroundImageUrl?.trim() ?? "";
  const brandBg = buildBrandBackground({
    backgroundImageUrl: normalizedImageUrl || undefined,
    backgroundAnchor,
    backgroundAttachment: allowPageScroll ? "fixed" : "scroll",
  });
  return {
    position: "relative",
    zIndex: 1,
    width: "100%",
    maxWidth: "576px !important",
    mx: "auto",
    px: 2,
    boxSizing: "border-box",
    containerType: "inline-size",
    backgroundColor: backgroundColor ?? "transparent",
    ...brandBg,
    backgroundRepeat: "no-repeat",
    backgroundClip: "border-box",
    fontFamily: brandFontFamily,
    fontStyle: "normal",
    "&, & *": {
      fontStyle: "normal",
    },
    "& .MuiTypography-root, & .MuiButton-root, & .MuiChip-root, & .MuiInputBase-root, & .MuiFormLabel-root":
      {
        fontFamily: brandFontFamily,
        fontStyle: "normal",
      },
    pt: isJoinScreen ? 5 : 2,
    pb: isJoinScreen
      ? "calc(env(safe-area-inset-bottom, 0px) + 48px)"
      : "calc(env(safe-area-inset-bottom, 0px) + 96px)",
    minHeight: "100dvh",
    height: "100dvh",
    overflowY: allowPageScroll ? "auto" : "hidden",
    WebkitOverflowScrolling: allowPageScroll ? "touch" : undefined,
    display: "flex",
    flexDirection: "column",
    justifyContent: "flex-start",
    alignItems: isJoinScreen ? "center" : "stretch",
  };
}

type EventTitleBlockProps = {
  joined: boolean;
  isJoinScreen?: boolean;
  shouldShowEventTitle: boolean;
  joinPending: boolean;
  hasActiveQuestion: boolean;
  brandLogoUrl: string;
  brandFontFamily: string;
  titleText: string;
};

export function EventTitleBlock(props: EventTitleBlockProps) {
  const {
    joined,
    isJoinScreen = false,
    shouldShowEventTitle,
    joinPending,
    hasActiveQuestion,
    brandLogoUrl,
    brandFontFamily,
    titleText,
  } = props;
  const safeBrandLogoUrl = sanitizeClientAssetUrl(brandLogoUrl);
  const normalizedTitleText = titleText.trim();
  const showTitle = shouldShowEventTitle && normalizedTitleText.length > 0;
  if (
    (!joined && joinPending) ||
    (joined && !shouldShowEventTitle) ||
    (!joined && !shouldShowEventTitle && !isJoinScreen) ||
    (!safeBrandLogoUrl && !showTitle)
  ) {
    return null;
  }
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: isJoinScreen ? "flex-start" : "center",
        justifyContent: isJoinScreen ? "flex-start" : "center",
        minHeight: joined ? 0 : 0,
        width: "100%",
        maxWidth: "100%",
        boxSizing: "border-box",
        flexShrink: 0,
        ...(isJoinScreen
          ? {
              px: pcq(2, 0),
              mt: pcq(1, 1.5),
              mb: 4,
              alignSelf: "stretch",
            }
          : {}),
        ...(hasActiveQuestion ? { minHeight: 0, mb: 2 } : {}),
        ...(joined ? { mb: 4 } : {}),
      }}
    >
      <Stack
        spacing={isJoinScreen ? 1.5 : 1}
        alignItems={isJoinScreen ? "flex-start" : "center"}
        sx={{ width: "100%" }}
      >
        {safeBrandLogoUrl ? (
          <Box
            component="img"
            src={resolveClientAssetUrl(safeBrandLogoUrl)}
            alt="Логотип"
            sx={{
              alignSelf: "flex-start",
              mb: isJoinScreen ? 0.5 : 1.5,
              maxHeight: 56,
              maxWidth: isJoinScreen ? "min(56cqw, 220px)" : "min(60cqw, 280px)",
              objectFit: "contain",
            }}
          />
        ) : null}
        {showTitle ? (
          <Typography
            variant="h3"
            gutterBottom={!isJoinScreen}
            align="left"
            sx={
              isJoinScreen
                ? {
                    ...playerEventTitleSx(brandFontFamily),
                    fontSize: "clamp(1.35rem, 4.5cqw, 2.1rem)",
                    lineHeight: 1.12,
                    letterSpacing: 0.2,
                    mb: 0,
                  }
                : playerEventTitleSx(brandFontFamily)
            }
          >
            {titleText}
          </Typography>
        ) : null}
      </Stack>
    </Box>
  );
}

type PlayerTilesGridProps = {
  tileOrder: string[];
  gridColumns: 2 | 3;
  visibleBannerById: Map<string, BannerTile>;
  speakerTileVisible: boolean;
  onSpeakerOpen: () => void;
  speakerTileBackgroundColor: string;
  speakerTileTextColor: string;
  brandPrimaryColor: string;
  speakerTileText: string;
  programTileText: string;
  programTileBackgroundColor: string;
  programTileTextColor: string;
  programTileLinkUrl: string;
  programTileVisible: boolean;
  photoWallTileVisible: boolean;
  photoWallCollageSrcs: string[];
  onOpenPhotoWall: () => void;
  videoWallTileVisible: boolean;
  videoWallTileCoverUrl: string;
  onOpenVideoWall: () => void;
  playerQuizResultsTilesBySubQuizId: Map<string, PlayerQuizResultsTileModel>;
  onOpenQuizReport: (subQuizId: string) => void;
  playerVoteOptionTextColor: string;
  playerVoteProgressBarColor: string;
  visibleResultTiles: NonNullable<QuizState["playerVisibleResults"]>;
  onSelectQuestion: (questionId: string) => void;
  onBannerClick: (bannerId: string) => void;
};

export function PlayerTilesGrid(props: PlayerTilesGridProps) {
  const {
    tileOrder,
    gridColumns,
    visibleBannerById,
    speakerTileVisible,
    onSpeakerOpen,
    speakerTileBackgroundColor,
    speakerTileTextColor,
    brandPrimaryColor,
    speakerTileText,
    programTileText,
    programTileBackgroundColor,
    programTileTextColor,
    programTileLinkUrl,
    programTileVisible,
    photoWallTileVisible,
    photoWallCollageSrcs,
    onOpenPhotoWall,
    videoWallTileVisible,
    videoWallTileCoverUrl,
    onOpenVideoWall,
    playerQuizResultsTilesBySubQuizId,
    onOpenQuizReport,
    playerVoteOptionTextColor,
    playerVoteProgressBarColor,
    visibleResultTiles,
    onSelectQuestion,
    onBannerClick,
  } = props;

  return (
    <Box
      sx={{
        width: "100%",
        display: "grid",
        ...buildPlayerTilesGridColumnsSx(gridColumns),
        justifyContent: "stretch",
        gap: pcq(1.5, 2),
        mb: 2,
        mt: 1.5,
        alignItems: "start",
      }}
    >
      {tileOrder.map((tileId) => {
        if (tileId === SPEAKER_TILE_ID) {
          if (!speakerTileVisible) return null;
          return (
            <Box
              key={SPEAKER_TILE_ID}
              component="button"
              type="button"
              onClick={onSpeakerOpen}
              sx={{
                gridColumn: "1 / -1",
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-start",
                width: "100%",
                height: "auto",
                justifySelf: "stretch",
                position: "relative",
                border: "none",
                borderRadius: 2,
                px: 2.5,
                py: 2,
                cursor: "pointer",
                textAlign: "left",
                whiteSpace: "pre-line",
                backgroundColor: speakerTileBackgroundColor || brandPrimaryColor,
                color: speakerTileTextColor || "#fff",
                boxShadow: 3,
                transition: "background-color 120ms ease",
                "&:hover": {
                  backgroundColor: alpha(speakerTileBackgroundColor, 0.88),
                },
              }}
            >
              <QuestionAnswerIcon
                sx={{
                  position: "absolute",
                  right: 10,
                  bottom: 10,
                  width: 20,
                  height: 20,
                  p: 1,
                  borderRadius: "50%",
                  bgcolor: "transparent",
                  border: `1px solid ${speakerTileTextColor || "#fff"}`,
                  color: speakerTileTextColor || "#fff",
                  boxSizing: "content-box",
                }}
                aria-hidden
              />
              <Typography component="span" sx={playerFullWidthTileLabelSx}>
                {speakerTileText}
              </Typography>
            </Box>
          );
        }
        if (tileId === PHOTO_WALL_TILE_ID) {
          if (!photoWallTileVisible || photoWallCollageSrcs.length === 0) return null;
          return (
            <PlayerPhotoWallCollageTile
              key={PHOTO_WALL_TILE_ID}
              photoSrcs={photoWallCollageSrcs}
              onClick={onOpenPhotoWall}
            />
          );
        }
        if (tileId === VIDEO_WALL_TILE_ID) {
          if (!videoWallTileVisible || !videoWallTileCoverUrl.trim()) return null;
          return (
            <PlayerVideoWallCollageTile
              key={VIDEO_WALL_TILE_ID}
              coverUrl={videoWallTileCoverUrl}
              onClick={onOpenVideoWall}
            />
          );
        }
        if (tileId === PROGRAM_TILE_ID) {
          const safeProgramTileLinkUrl = sanitizeExternalHttpUrl(programTileLinkUrl);
          if (!programTileVisible || !safeProgramTileLinkUrl) return null;
          return (
            <Box
              key={PROGRAM_TILE_ID}
              component="a"
              href={safeProgramTileLinkUrl}
              target="_blank"
              rel="noopener noreferrer"
              sx={{
                gridColumn: "1 / -1",
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-start",
                width: "100%",
                height: "auto",
                justifySelf: "stretch",
                position: "relative",
                border: "none",
                borderRadius: 2,
                px: 2.5,
                py: 2,
                cursor: "pointer",
                textAlign: "left",
                whiteSpace: "pre-line",
                backgroundColor: programTileBackgroundColor || brandPrimaryColor,
                color: programTileTextColor || "#fff",
                boxShadow: 3,
                textDecoration: "none",
                transition: "background-color 120ms ease",
                "&:hover": {
                  backgroundColor: alpha(programTileBackgroundColor || brandPrimaryColor, 0.88),
                },
              }}
            >
              <EventNoteIcon
                sx={{
                  position: "absolute",
                  right: 10,
                  bottom: 10,
                  width: 20,
                  height: 20,
                  p: 1,
                  borderRadius: "50%",
                  bgcolor: "transparent",
                  border: `1px solid ${programTileTextColor || "#fff"}`,
                  color: programTileTextColor || "#fff",
                  boxSizing: "content-box",
                }}
                aria-hidden
              />
              <Typography component="span" sx={playerFullWidthTileLabelSx}>
                {programTileText}
              </Typography>
            </Box>
          );
        }
        if (isQuizResultsTileId(tileId)) {
          const reportTile = playerQuizResultsTilesBySubQuizId.get(tileId);
          if (!reportTile) return null;
          return (
            <PlayerQuizResultsTile
              key={tileId}
              title={reportTile.title}
              score={reportTile.score}
              brandPrimaryColor={brandPrimaryColor}
              textColor={playerVoteOptionTextColor || "#000"}
              onClick={() => onOpenQuizReport(reportTile.subQuizId)}
            />
          );
        }
        const banner = visibleBannerById.get(tileId);
        if (!banner) return null;
        const safeBannerLinkUrl = sanitizeBannerLinkUrl(banner.linkUrl);
        if (!safeBannerLinkUrl) return null;
        const bannerOpensMail = safeBannerLinkUrl.startsWith("mailto:");
        const isTileVisual = banner.visualStyle === "tile";
        if (isTileVisual) {
          const tileText = banner.text?.trim() || "Баннер";
          const tileBg = banner.backgroundColor?.trim() || brandPrimaryColor;
          const tileFg = banner.textColor?.trim() || "#fff";
          return (
            <Box
              key={banner.id}
              component="a"
              href={safeBannerLinkUrl}
              {...(bannerOpensMail ? {} : { target: "_blank", rel: "noopener noreferrer" })}
              onClick={() => onBannerClick(banner.id)}
              sx={{
                gridColumn: "1 / -1",
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-start",
                width: "100%",
                height: "auto",
                justifySelf: "stretch",
                position: "relative",
                border: "none",
                borderRadius: 2,
                px: 2.5,
                py: 2,
                cursor: "pointer",
                textAlign: "left",
                textDecoration: "none",
                whiteSpace: "pre-line",
                backgroundColor: tileBg,
                color: tileFg,
                boxShadow: 3,
                transition: "background-color 120ms ease",
                "&:hover": {
                  backgroundColor: alpha(tileBg, 0.88),
                },
              }}
            >
              <Typography component="span" sx={playerFullWidthTileLabelSx}>
                {tileText}
              </Typography>
            </Box>
          );
        }
        const safeBannerBackgroundUrl = sanitizeClientAssetUrl(banner.backgroundUrl);
        if (!safeBannerBackgroundUrl) return null;
        return (
          <Box
            key={banner.id}
            component="a"
            href={safeBannerLinkUrl}
            {...(bannerOpensMail ? {} : { target: "_blank", rel: "noopener noreferrer" })}
            onClick={() => onBannerClick(banner.id)}
            sx={{
              gridColumn:
                banner.size === "1x1" ? "span 1" : banner.size === "full" ? "1 / -1" : "span 2",
              display: "block",
              width: "100%",
              justifySelf: "stretch",
              minWidth: 0,
              aspectRatio:
                banner.size === "1x1" ? "1 / 1" : banner.size === "full" ? "4 / 1" : "2 / 1",
              borderRadius: 2,
              overflow: "hidden",
              textDecoration: "none",
            }}
          >
            <Box
              component="img"
              src={resolveClientAssetUrl(safeBannerBackgroundUrl)}
              alt=""
              aria-hidden
              sx={{
                width: "100%",
                height: "100%",
                display: "block",
                objectFit: "cover",
                objectPosition: "center",
              }}
            />
          </Box>
        );
      })}
      {visibleResultTiles.map((tile) => (
        <PlayerVisibleResultTileCard
          key={`player-result-${tile.questionId}`}
          tile={tile}
          playerVoteOptionTextColor={playerVoteOptionTextColor}
          playerVoteProgressBarColor={playerVoteProgressBarColor}
          onSelect={() => onSelectQuestion(tile.questionId)}
        />
      ))}
    </Box>
  );
}

type ConnectionChipState = QuizPlayConnectionIndicator;

const PLAYER_BAR_ROOT_SX: SxProps<Theme> = { mb: 3 };

const NICKNAME_CHIP_SX: SxProps<Theme> = {
  alignItems: "center",
  cursor: "pointer",
  color: "#111",
  borderColor: "rgba(0,0,0,0.35)",
  bgcolor: "rgba(255,255,255,0.92)",
  "&:hover, &.MuiChip-clickable:hover, &.MuiChip-clickableColorDefault:hover": {
    bgcolor: "rgba(255,255,255,0.92)",
    borderColor: "rgba(0,0,0,0.35)",
  },
  "& .MuiChip-icon": {
    color: "rgba(0,0,0,0.72)",
  },
  "& .MuiChip-label": {
    display: "flex",
    alignItems: "center",
    height: "100%",
    fontWeight: 400,
    color: "#111",
  },
};

const CONNECTION_DOT_SX = {
  width: 10,
  height: 10,
  borderRadius: "50%",
  flexShrink: 0,
  boxShadow: "0 0 0 2px rgba(255,255,255,0.55)",
} as const;

const JOIN_CARD_ROOT_SX: SxProps<Theme> = {
  width: "100%",
  maxWidth: 520,
  mx: "auto",
  bgcolor: "transparent",
  borderColor: "transparent",
  boxShadow: "none",
};

export const JOIN_SCREEN_STACK_SX: SxProps<Theme> = {
  width: "100%",
  maxWidth: 520,
  display: "flex",
  flexDirection: "column",
  alignItems: "stretch",
  gap: 1.5,
  // Короткая форма — по центру оставшейся высоты; длинная задаёт высоту страницы.
  my: "auto",
  flexShrink: 0,
};

export const JOIN_SCREEN_MAIN_SX: SxProps<Theme> = {
  // Растём, если места много; не сжимаемся ниже контента — скролл у контейнера страницы.
  flex: "1 0 auto",
  width: "100%",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  pb: 5,
};

const JOIN_CARD_CONTENT_SX: SxProps<Theme> = {
  bgcolor: "rgba(38, 38, 38, 0.84)",
  color: "#fff",
  backdropFilter: "blur(4px)",
  border: "1px solid rgba(255,255,255,0.2)",
  borderRadius: 2,
  boxShadow: "0 18px 48px rgba(0,0,0,0.45)",
  p: 2,
  "&:last-child": { pb: 2 },
};

export function buildJoinNicknameInputSx(
  focusColor: string,
  formTextColor: string,
  brandFontFamily?: string,
): SxProps<Theme> {
  const outlineSx = {
    color: formTextColor,
    "& .MuiOutlinedInput-input": { color: formTextColor },
    "& .MuiOutlinedInput-notchedOutline": {
      borderColor: alpha(formTextColor, 0.45),
    },
    "&:hover .MuiOutlinedInput-notchedOutline": {
      borderColor: alpha(formTextColor, 0.72),
    },
    "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
      borderColor: focusColor,
    },
  };
  const fontSx: SxProps<Theme> = brandFontFamily
    ? {
        fontFamily: brandFontFamily,
        fontStyle: "normal",
        "& .MuiOutlinedInput-input": {
          fontFamily: brandFontFamily,
          fontStyle: "normal",
        },
        "& .MuiSelect-select": {
          fontFamily: brandFontFamily,
          fontStyle: "normal",
        },
        "& .MuiInputBase-input::placeholder": {
          fontFamily: brandFontFamily,
          fontStyle: "normal",
          opacity: 1,
        },
        "& input::placeholder, & textarea::placeholder": {
          fontFamily: brandFontFamily,
          fontStyle: "normal",
          opacity: 1,
        },
      }
    : {};
  return {
    minHeight: 56,
    ...outlineSx,
    ...fontSx,
    "& .MuiOutlinedInput-root": {
      ...outlineSx,
      ...(brandFontFamily ? { fontFamily: brandFontFamily, fontStyle: "normal" } : {}),
    },
  };
}

const RANDOM_NICKNAME_BUTTON_SX: SxProps<Theme> = {
  color: "#ffffff",
  borderColor: "rgba(255, 255, 255, 0.5)",
  minHeight: 56,
  px: 4,
  mx: pcq(0, 1),
  minWidth: { "@sm": 180 },
  whiteSpace: "nowrap",
  "&:hover": {
    borderColor: "rgba(255, 255, 255, 0.75)",
  },
};

export function buildBrandPrimaryContainedButtonSx(
  backgroundColor: string,
  textColor: string,
): SxProps<Theme> {
  return {
    bgcolor: backgroundColor,
    color: textColor,
    "&:hover": { bgcolor: backgroundColor, filter: "brightness(0.94)" },
  };
}

export function buildBrandOutlinedButtonSx(textColor: string): SxProps<Theme> {
  return {
    color: textColor,
    borderColor: alpha(textColor, 0.45),
    "&:hover": {
      borderColor: alpha(textColor, 0.72),
      bgcolor: alpha(textColor, 0.08),
    },
  };
}

type PlayerIdentityBarProps = {
  nickname: string;
  connectionChip: ConnectionChipState;
  onNicknameClick: () => void;
};

export function PlayerIdentityBar(props: PlayerIdentityBarProps) {
  const { nickname, connectionChip, onNicknameClick } = props;
  const dotColor = quizPlayConnectionDotColor(connectionChip.tone);
  return (
    <Box sx={PLAYER_BAR_ROOT_SX}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
        <Stack direction="row" spacing={0.75} alignItems="center">
          <Chip
            size="small"
            label={nickname.trim() || "без ника"}
            variant="outlined"
            onClick={onNicknameClick}
            sx={NICKNAME_CHIP_SX}
          />
          <Tooltip title="Изменить имя">
            <IconButton size="small" aria-label="Изменить имя" onClick={onNicknameClick}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
        <Tooltip title={connectionChip.label}>
          <Box
            component="span"
            role="status"
            aria-label={connectionChip.label}
            sx={{
              ...CONNECTION_DOT_SX,
              bgcolor: dotColor,
            }}
          />
        </Tooltip>
      </Stack>
    </Box>
  );
}

type ReactionMetaItem = {
  type: ReactionType;
  emoji: string;
};

type ReactionsDockProps = {
  reactions: ReactionMetaItem[];
  onToggleReaction: (type: ReactionType) => void;
  brandPrimaryColor: string;
};

type ReactionBurst = {
  id: string;
  emoji: string;
  x: number;
  y: number;
  driftX: number;
  size: number;
  durationMs: number;
};

export function ReactionsDock(props: ReactionsDockProps) {
  const { reactions, onToggleReaction, brandPrimaryColor } = props;
  const [bursts, setBursts] = useState<ReactionBurst[]>([]);

  const spawnBurstsFromButton = (emoji: string, target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return;
    const rect = target.getBoundingClientRect();
    const startX = rect.left + rect.width / 2;
    const startY = rect.top + rect.height * 0.45;
    const next: ReactionBurst[] = Array.from({ length: 3 }, (_, i) => ({
      id: `${Date.now()}_${emoji}_${i}_${Math.random().toString(36).slice(2, 7)}`,
      emoji,
      x: startX,
      y: startY,
      driftX: (Math.random() - 0.5) * 42,
      size: 24 + Math.round(Math.random() * 8),
      durationMs: 760 + Math.round(Math.random() * 320),
    }));
    setBursts((prev) => [...prev, ...next]);
  };

  const removeBurst = (id: string) => {
    setBursts((prev) => prev.filter((b) => b.id !== id));
  };

  return (
    <Box
      sx={{
        position: "fixed",
        left: "50%",
        transform: "translateX(-50%)",
        width: "100%",
        maxWidth: 576,
        bottom: 0,
        zIndex: 1450,
        containerType: "inline-size",
        px: pcq(1.25, 2),
        pb: pcq(1.25, 2),
      }}
    >
      {bursts.map((burst) => (
        <Box
          key={burst.id}
          onAnimationEnd={() => removeBurst(burst.id)}
          sx={{
            position: "fixed",
            left: burst.x,
            top: burst.y,
            zIndex: 1500,
            pointerEvents: "none",
            fontSize: `${burst.size}px`,
            lineHeight: 1,
            transform: "translate(-50%, -50%)",
            animation:
              "mqReactionBurstUp var(--mq-burst-duration) cubic-bezier(0.22, 0.9, 0.22, 1) forwards",
            "--mq-burst-drift-x": `${burst.driftX}px`,
            "--mq-burst-duration": `${burst.durationMs}ms`,
            "@keyframes mqReactionBurstUp": {
              "0%": {
                opacity: 0,
                transform: "translate(-50%, -50%) scale(0.75)",
              },
              "18%": {
                opacity: 1,
                transform: "translate(-50%, -64%) scale(1)",
              },
              "100%": {
                opacity: 0,
                transform: "translate(calc(-50% + var(--mq-burst-drift-x)), -360%) scale(0.92)",
              },
            },
          }}
        >
          {burst.emoji}
        </Box>
      ))}
      <Stack
        direction="row"
        spacing={1}
        justifyContent="center"
        flexWrap="wrap"
        useFlexGap
        sx={{ overflowX: "visible", pb: 0.25 }}
      >
        {reactions.map((item) => {
          // Эмодзи — квадрат 76×76; длинный текст — ширина по контенту (min = тот же размер).
          const isShortGlyph = Array.from(item.emoji.trim()).length <= 2;
          return (
            <Button
              key={item.type}
              variant="outlined"
              color="inherit"
              size="large"
              onClick={(event) => {
                onToggleReaction(item.type);
                spawnBurstsFromButton(item.emoji, event.currentTarget);
              }}
              sx={{
                bgcolor: "rgba(0, 0, 0, 0.52)",
                borderWidth: 2,
                borderColor: brandPrimaryColor,
                color: brandPrimaryColor,
                "&:hover": {
                  bgcolor: "rgba(0, 0, 0, 0.62)",
                  borderWidth: 2,
                  borderColor: brandPrimaryColor,
                  color: brandPrimaryColor,
                },
                "&:active": {
                  bgcolor: brandPrimaryColor,
                  borderColor: brandPrimaryColor,
                  color: contrastingTextOnColor(brandPrimaryColor),
                },
                "&.Mui-focusVisible": {
                  bgcolor: "rgba(0, 0, 0, 0.52)",
                  borderColor: brandPrimaryColor,
                  color: brandPrimaryColor,
                },
                ".MuiTouchRipple-child": {
                  backgroundColor: brandPrimaryColor,
                },
                textTransform: "none",
                minWidth: pcq(76, 86),
                minHeight: pcq(76, 86),
                width: "auto",
                height: "auto",
                px: isShortGlyph ? 0 : pcq(1.75, 2.25),
                py: isShortGlyph ? 0 : pcq(1.25, 1.5),
                fontWeight: 700,
                borderRadius: 1.5,
              }}
            >
              <Box
                component="span"
                sx={{
                  fontSize: isShortGlyph ? pcq("1.8rem", "2rem") : pcq("0.95rem", "1.05rem"),
                  lineHeight: isShortGlyph ? 1 : 1.2,
                  whiteSpace: "nowrap",
                  maxWidth: "100%",
                  color: "inherit",
                }}
              >
                {item.emoji}
              </Box>
            </Button>
          );
        })}
      </Stack>
    </Box>
  );
}

type JoinCardProps = {
  formBackgroundColor: string;
  formTextColor: string;
  formInputTextColor: string;
  brandFontFamily: string;
  nickname: string;
  nicknameError?: string;
  nicknameInputRef: RefObject<HTMLInputElement | null>;
  onNicknameChange: (value: string) => void;
  onRandomNickname: () => void;
  onJoin: () => void;
};

export function JoinCard(props: JoinCardProps) {
  const {
    formBackgroundColor,
    formTextColor,
    formInputTextColor,
    brandFontFamily,
    nickname,
    nicknameError,
    nicknameInputRef,
    onNicknameChange,
    onRandomNickname,
    onJoin,
  } = props;
  return (
    <Card variant="outlined" sx={JOIN_CARD_ROOT_SX}>
      <CardContent sx={JOIN_CARD_CONTENT_SX}>
        <Stack spacing={2}>
          <Stack spacing={0.75}>
            <Stack
              direction={pcq<"column" | "row">("column", "row")}
              spacing={0}
              sx={{ gap: pcq(1.5, 1.5) }}
            >
              <OutlinedInput
                autoFocus
                inputRef={nicknameInputRef}
                value={nickname}
                onChange={(e) => onNicknameChange(e.target.value)}
                placeholder="Введите имя или используйте случайное"
                fullWidth
                error={Boolean(nicknameError)}
                sx={buildJoinNicknameInputSx(
                  formBackgroundColor,
                  formInputTextColor,
                  brandFontFamily,
                )}
              />
              <Button
                variant="outlined"
                onClick={onRandomNickname}
                sx={{
                  ...RANDOM_NICKNAME_BUTTON_SX,
                  color: formInputTextColor,
                  borderColor: alpha(formInputTextColor, 0.45),
                  "&:hover": {
                    borderColor: alpha(formInputTextColor, 0.72),
                  },
                }}
              >
                Случайное имя
              </Button>
            </Stack>
            {nicknameError ? (
              <Typography variant="body2" color="error" sx={{ px: 0.25 }}>
                {nicknameError}
              </Typography>
            ) : null}
          </Stack>
          <Button
            variant="contained"
            onClick={onJoin}
            sx={buildBrandPrimaryContainedButtonSx(formBackgroundColor, formTextColor)}
          >
            Войти
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}

export type JoinNetworkingProfileFields = NetworkingProfileTextFields;

type JoinNetworkingCardProps = {
  formBackgroundColor: string;
  formTextColor: string;
  formInputTextColor: string;
  brandFontFamily: string;
  values: JoinNetworkingProfileFields;
  formError?: string;
  onChange: (patch: Partial<JoinNetworkingProfileFields>) => void;
  onJoin: () => void;
  mode: NetworkingJoinFormMode;
  fields?: NetworkingJoinFormFields;
  copy?: NetworkingJoinFormCopy;
};

export function JoinNetworkingCard(props: JoinNetworkingCardProps) {
  const {
    formBackgroundColor,
    formTextColor,
    formInputTextColor,
    brandFontFamily,
    values,
    formError,
    onChange,
    onJoin,
    mode,
    fields,
    copy,
  } = props;
  const fieldSx = buildJoinNicknameInputSx(
    formBackgroundColor,
    formInputTextColor,
    brandFontFamily,
  );
  const visibility = getNetworkingJoinFieldVisibility(mode, fields, copy);
  const privacyPolicyUrl =
    mode === "networking" || mode === "pharma"
      ? sanitizeExternalHttpUrl(copy?.privacyPolicyUrl)
      : "";
  return (
    <Card variant="outlined" sx={JOIN_CARD_ROOT_SX}>
      <CardContent sx={JOIN_CARD_CONTENT_SX}>
        <Stack spacing={1.5}>
          <OutlinedInput
            autoFocus
            value={values.fullName}
            onChange={(e) => onChange({ fullName: e.target.value })}
            placeholder="ФИО *"
            fullWidth
            error={Boolean(formError)}
            sx={fieldSx}
          />
          {visibility.showJobTitle ? (
            <OutlinedInput
              value={values.jobTitle}
              onChange={(e) => onChange({ jobTitle: e.target.value })}
              placeholder={networkingJoinFieldPlaceholder(
                "Должность",
                undefined,
                visibility.jobTitleRequired,
              )}
              fullWidth
              sx={fieldSx}
            />
          ) : null}
          {visibility.showCompany ? (
            <OutlinedInput
              value={values.company}
              onChange={(e) => onChange({ company: e.target.value })}
              placeholder={networkingJoinFieldPlaceholder(
                visibility.companyLabel,
                undefined,
                visibility.companyRequired,
              )}
              fullWidth
              sx={fieldSx}
            />
          ) : null}
          {visibility.showOffers ? (
            <OutlinedInput
              value={values.offers}
              onChange={(e) => onChange({ offers: e.target.value })}
              placeholder={networkingJoinFieldPlaceholder(
                visibility.offersLabel,
                visibility.offersPlaceholder,
                visibility.offersRequired,
              )}
              fullWidth
              multiline
              minRows={2}
              sx={fieldSx}
            />
          ) : null}
          {visibility.showSeeking ? (
            <OutlinedInput
              value={values.seeking}
              onChange={(e) => onChange({ seeking: e.target.value })}
              placeholder={networkingJoinFieldPlaceholder(
                visibility.seekingLabel,
                visibility.seekingPlaceholder,
                visibility.seekingRequired,
              )}
              fullWidth
              multiline
              minRows={2}
              sx={fieldSx}
            />
          ) : null}
          {visibility.showPhone ? (
            <OutlinedInput
              value={values.phone}
              onChange={(e) => onChange({ phone: e.target.value })}
              placeholder={networkingJoinFieldPlaceholder(
                "Телефон",
                undefined,
                visibility.phoneRequired,
              )}
              fullWidth
              type="tel"
              inputMode="tel"
              sx={fieldSx}
            />
          ) : null}
          {visibility.showEmail ? (
            <OutlinedInput
              value={values.email}
              onChange={(e) => onChange({ email: e.target.value })}
              placeholder={networkingJoinFieldPlaceholder(
                "Почта",
                undefined,
                visibility.emailRequired,
              )}
              fullWidth
              type="email"
              inputMode="email"
              sx={fieldSx}
            />
          ) : null}
          {formError ? (
            <Typography variant="body2" color="error" sx={{ px: 0.25 }}>
              {formError}
            </Typography>
          ) : null}
          {privacyPolicyUrl ? (
            <Typography
              variant="caption"
              sx={{
                px: 0.25,
                color: formInputTextColor,
                opacity: 0.85,
                lineHeight: 1.35,
              }}
            >
              {NETWORKING_JOIN_PRIVACY_CONSENT_PREFIX}{" "}
              <Link
                href={privacyPolicyUrl}
                target="_blank"
                rel="noopener noreferrer"
                underline="none"
                sx={{
                  color: formBackgroundColor,
                  opacity: 1,
                  fontWeight: 600,
                  "&:hover": { color: formBackgroundColor, opacity: 0.85 },
                }}
              >
                {NETWORKING_JOIN_PRIVACY_CONSENT_LINK_LABEL}
              </Link>
            </Typography>
          ) : null}
          <Button
            variant="contained"
            onClick={onJoin}
            sx={buildBrandPrimaryContainedButtonSx(formBackgroundColor, formTextColor)}
          >
            Войти
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}

export function RestoreJoinPendingBlock() {
  return (
    <Box
      sx={{
        mt: pcq(2, "auto"),
        mb: pcq("calc(env(safe-area-inset-bottom, 0px) + 76px)", 5),
        width: "100%",
        minHeight: 220,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <CircularProgress size={42} />
    </Box>
  );
}

type CompletionOverlayProps = {
  brandPrimaryColor: string;
  /** Подзаголовок под «Квиз завершён»; если пусто — блок не показывается. */
  message?: string;
  /** Доп. строка, например «Ваш результат: N баллов». */
  scoreLine?: string;
  onClose: () => void;
  compact?: boolean;
};

export function CompletionOverlay(props: CompletionOverlayProps) {
  const { brandPrimaryColor, message, scoreLine, onClose, compact = false } = props;
  const messageTrimmed = message?.trim() ?? "";
  return (
    <Box
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 1400,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        p: pcq(1.5, 2.5),
        backgroundColor: "rgba(0, 0, 0, 0.42)",
      }}
    >
      <Card
        variant="outlined"
        sx={{
          width: "100%",
          maxWidth: 576,
          maxHeight: "92vh",
          overflowY: "auto",
          containerType: "inline-size",
        }}
      >
        <CardContent sx={{ position: "relative" }}>
          <IconButton
            aria-label="Закрыть"
            size="small"
            onClick={onClose}
            sx={{ position: "absolute", top: 8, right: 8, color: brandPrimaryColor }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
          <Stack alignItems="center" spacing={2} sx={{ textAlign: "center", py: compact ? 1 : 2 }}>
            <EmojiEventsIcon sx={{ fontSize: 64, color: brandPrimaryColor }} aria-hidden />
            <Typography variant="h5" component="p" sx={{ fontWeight: 700 }}>
              Квиз завершён
            </Typography>
            {messageTrimmed ? (
              <Typography variant="body1" color="text.secondary">
                {messageTrimmed}
              </Typography>
            ) : null}
            {scoreLine ? (
              <Typography
                variant="h6"
                component="p"
                sx={{ fontWeight: 700, color: brandPrimaryColor }}
              >
                {scoreLine}
              </Typography>
            ) : null}
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
