import { useEffect, useState, type ReactNode } from "react";
import { Box, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { animated, useSpring } from "@react-spring/web";
import {
  roundFactPercent,
  voteFillOutlineColor,
  voteProgressBarFillStyle,
  type FactProjectorOrientation,
} from "@meyouquize/shared";
import {
  FACT_CALLOUT_OFFSET,
  FACT_LABEL_MAX_WIDTH,
  FACT_SEGMENT_COUNT,
  FACT_SEGMENT_GAP,
  FACT_TRACK_HEIGHT_VH,
  FACT_TRACK_LENGTH,
  FACT_TRACK_THICKNESS,
} from "../../features/voteUi/factScaleUi";

type Props = {
  orientation?: FactProjectorOrientation;
  primaryLabel: string;
  secondaryLabel: string;
  /** Доля голосов за primary (верх / лево), 0–100. */
  primaryPercent: number;
  voteOptionTextColor?: string;
  voteProgressTrackColor?: string;
  voteProgressBarColor?: string;
};

function FactEndLabel(props: {
  text: string;
  voteOptionTextColor: string;
  accentColor: string;
  /** Куда смотрит соединитель к шкале. */
  connector: "down" | "up" | "right" | "left";
}) {
  const { text, voteOptionTextColor, accentColor, connector } = props;
  const verticalConnector = connector === "down" || connector === "up";

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection:
          connector === "down"
            ? "column"
            : connector === "up"
              ? "column-reverse"
              : connector === "right"
                ? "row"
                : "row-reverse",
        alignItems: "center",
        flexShrink: 0,
        maxWidth: FACT_LABEL_MAX_WIDTH,
      }}
    >
      <Box
        sx={{
          position: "relative",
          px: { xs: 2.75, sm: 3.75, md: 4.75 },
          py: { xs: 1.15, sm: 1.35, md: 1.6 },
          bgcolor: alpha("#05080f", 0.72),
          border: `2px solid ${alpha(accentColor, 0.95)}`,
          // Срезанные углы — tech-пластина, не «ромб».
          clipPath:
            "polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0 calc(100% - 14px), 0 14px)",
          boxShadow: `0 0 26px ${alpha(accentColor, 0.35)}, inset 0 0 18px ${alpha(accentColor, 0.12)}`,
          textAlign: "center",
          "&::before, &::after": {
            content: '""',
            position: "absolute",
            width: 10,
            height: 10,
            borderColor: alpha(accentColor, 0.9),
            borderStyle: "solid",
            pointerEvents: "none",
          },
          "&::before": {
            top: 6,
            left: 6,
            borderWidth: "2px 0 0 2px",
          },
          "&::after": {
            bottom: 6,
            right: 6,
            borderWidth: "0 2px 2px 0",
          },
        }}
      >
        <Typography
          sx={{
            color: voteOptionTextColor,
            fontWeight: 800,
            letterSpacing: { xs: "0.12em", md: "0.16em" },
            textTransform: "uppercase",
            fontSize: { xs: "1.35rem", sm: "1.7rem", md: "2.15rem" },
            lineHeight: 1.05,
            textShadow: `0 0 16px ${alpha(accentColor, 0.55)}`,
            whiteSpace: "nowrap",
          }}
        >
          {text}
        </Typography>
      </Box>
      <Box
        aria-hidden
        sx={{
          bgcolor: alpha(accentColor, 0.85),
          boxShadow: `0 0 10px ${alpha(accentColor, 0.55)}`,
          flexShrink: 0,
          ...(verticalConnector
            ? { width: "2px", height: { xs: 18, sm: 22, md: 28 } }
            : { height: "2px", width: { xs: 18, sm: 22, md: 28 } }),
        }}
      />
    </Box>
  );
}

/** Сколько делений заполнить (дробное): 15.4 → 15 целых + 40% следующей ячейки. */
function factFillUnits(percent: number): number {
  if (!Number.isFinite(percent) || percent <= 0) return 0;
  if (percent >= 100) return FACT_SEGMENT_COUNT;
  return (percent / 100) * FACT_SEGMENT_COUNT;
}

function FactSegments(props: {
  orientation: FactProjectorOrientation;
  /** 0…FACT_SEGMENT_COUNT, может быть дробным для частичной ячейки. */
  fillUnits: number;
  barFillStyle: Record<string, unknown>;
  accentColor: string;
}) {
  const { orientation, fillUnits, barFillStyle, accentColor } = props;
  const isVertical = orientation === "vertical";
  const clamped = Math.max(0, Math.min(FACT_SEGMENT_COUNT, fillUnits));
  const fullCount = Math.floor(clamped);
  const partial = clamped - fullCount; // 0…1 для текущей ячейки

  const emptyCellSx = {
    bgcolor: alpha(accentColor, 0.1),
    border: `1.5px solid ${alpha(accentColor, 0.65)}`,
  } as const;

  const fullCellSx = {
    ...barFillStyle,
    border: `1px solid ${alpha(accentColor, 0.95)}`,
    boxShadow: `0 0 10px ${alpha(accentColor, 0.65)}, inset 0 0 8px ${alpha("#fff", 0.12)}`,
  } as const;

  return (
    <Box
      sx={{
        display: "grid",
        ...(isVertical
          ? {
              gridTemplateRows: `repeat(${FACT_SEGMENT_COUNT}, minmax(0, 1fr))`,
              gridTemplateColumns: "1fr",
              width: FACT_TRACK_THICKNESS,
              height: FACT_TRACK_HEIGHT_VH,
            }
          : {
              gridTemplateColumns: `repeat(${FACT_SEGMENT_COUNT}, minmax(0, 1fr))`,
              gridTemplateRows: "1fr",
              width: FACT_TRACK_LENGTH,
              height: FACT_TRACK_THICKNESS,
            }),
        gap: FACT_SEGMENT_GAP,
        p: { xs: "10px", sm: "12px", md: "14px" },
        borderRadius: 1.25,
        bgcolor: alpha("#000", 0.55),
        boxShadow: `0 0 28px ${alpha(accentColor, 0.32)}, inset 0 0 0 1px ${alpha(accentColor, 0.35)}`,
        border: `1px solid ${alpha(accentColor, 0.45)}`,
        flexShrink: 0,
        boxSizing: "border-box",
        overflow: "hidden",
      }}
    >
      {Array.from({ length: FACT_SEGMENT_COUNT }, (_, visualIndex) => {
        // Вертикаль: 0 сверху → 19 снизу; заливка растёт снизу.
        // Горизонталь: 0 слева → 19 справа; заливка растёт слева.
        const fillIndex = isVertical ? FACT_SEGMENT_COUNT - 1 - visualIndex : visualIndex;
        const isFull = fillIndex < fullCount;
        const isPartial = !isFull && fillIndex === fullCount && partial > 0.001;

        if (isFull) {
          return (
            <Box
              key={visualIndex}
              data-fact-cell={visualIndex}
              data-fact-filled="1"
              sx={{
                minWidth: 0,
                minHeight: 0,
                width: "100%",
                height: "100%",
                borderRadius: "3px",
                boxSizing: "border-box",
                ...fullCellSx,
              }}
            />
          );
        }

        if (isPartial) {
          const pct = `${Math.max(0, Math.min(100, partial * 100))}%`;
          return (
            <Box
              key={visualIndex}
              data-fact-cell={visualIndex}
              data-fact-filled="partial"
              sx={{
                position: "relative",
                minWidth: 0,
                minHeight: 0,
                width: "100%",
                height: "100%",
                borderRadius: "3px",
                boxSizing: "border-box",
                overflow: "hidden",
                ...emptyCellSx,
              }}
            >
              <Box
                sx={{
                  position: "absolute",
                  borderRadius: "2px",
                  boxSizing: "border-box",
                  ...barFillStyle,
                  boxShadow: `0 0 8px ${alpha(accentColor, 0.55)}`,
                  transition: isVertical ? "height 80ms linear" : "width 80ms linear",
                  ...(isVertical
                    ? { left: 0, right: 0, bottom: 0, height: pct }
                    : { top: 0, bottom: 0, left: 0, width: pct }),
                }}
              />
            </Box>
          );
        }

        return (
          <Box
            key={visualIndex}
            data-fact-cell={visualIndex}
            data-fact-filled="0"
            sx={{
              minWidth: 0,
              minHeight: 0,
              width: "100%",
              height: "100%",
              borderRadius: "3px",
              boxSizing: "border-box",
              ...emptyCellSx,
            }}
          />
        );
      })}
    </Box>
  );
}

function FactTrack(props: {
  orientation: FactProjectorOrientation;
  fillUnits: number;
  barFillStyle: Record<string, unknown>;
  accentColor: string;
  callout: ReactNode;
}) {
  const { orientation, fillUnits, barFillStyle, accentColor, callout } = props;
  return (
    <Box sx={{ position: "relative", flexShrink: 0 }}>
      <FactSegments
        orientation={orientation}
        fillUnits={fillUnits}
        barFillStyle={barFillStyle}
        accentColor={accentColor}
      />
      {callout}
    </Box>
  );
}

export function ProjectorFactScale(props: Props) {
  const {
    orientation = "vertical",
    primaryLabel,
    secondaryLabel,
    primaryPercent,
    voteOptionTextColor = "#fff",
    voteProgressTrackColor = "#fff",
    voteProgressBarColor = "#1976d2",
  } = props;

  /** Как обычные бары/температура: частота приходит с дашборда (debounce+maxWait), тут только плавность. */
  const livePercent = Number.isFinite(primaryPercent)
    ? Math.max(0, Math.min(100, primaryPercent))
    : 0;
  const barFillStyle = voteProgressBarFillStyle(voteProgressBarColor);
  const accentColor = voteFillOutlineColor(voteProgressBarColor);

  const [liveFillUnits, setLiveFillUnits] = useState(() => factFillUnits(livePercent));
  const [livePercentLabel, setLivePercentLabel] = useState(() => roundFactPercent(livePercent));

  // Конечная заливка/подпись при новом % (onChange spring в StrictMode иногда молчит).
  useEffect(() => {
    setLiveFillUnits(factFillUnits(livePercent));
    setLivePercentLabel(roundFactPercent(livePercent));
  }, [livePercent]);

  const floatSpring = useSpring({
    progress: livePercent,
    config: { tension: 120, friction: 18, clamp: true },
    onChange: ({ value }) => {
      const p = typeof value.progress === "number" ? value.progress : livePercent;
      const units = factFillUnits(p);
      const label = roundFactPercent(p);
      setLiveFillUnits((prev) => (Math.abs(prev - units) < 0.03 ? prev : units));
      setLivePercentLabel((prev) => (prev === label ? prev : label));
    },
  });

  const isVertical = orientation === "vertical";
  const primaryText = primaryLabel.trim() || "Вариант A";
  const secondaryText = secondaryLabel.trim() || "Вариант B";

  const leaderLine = (
    <Box
      component={animated.div}
      aria-hidden
      sx={{
        position: "absolute",
        pointerEvents: "none",
        zIndex: 2,
        bgcolor: alpha(accentColor, 0.9),
        boxShadow: `0 0 8px ${alpha(accentColor, 0.55)}`,
        ...(isVertical
          ? {
              left: "100%",
              width: {
                xs: FACT_CALLOUT_OFFSET.xs,
                sm: FACT_CALLOUT_OFFSET.sm,
                md: FACT_CALLOUT_OFFSET.md,
              },
              height: "2px",
              transform: "translateY(50%)",
            }
          : {
              bottom: "100%",
              height: {
                xs: FACT_CALLOUT_OFFSET.xs,
                sm: FACT_CALLOUT_OFFSET.sm,
                md: FACT_CALLOUT_OFFSET.md,
              },
              width: "2px",
              transform: "translateX(-50%)",
            }),
      }}
      style={
        isVertical
          ? { bottom: floatSpring.progress.to((v: number) => `${v}%`) }
          : { left: floatSpring.progress.to((v: number) => `${v}%`) }
      }
    />
  );

  const callout = (
    <>
      {leaderLine}
      <Box
        component={animated.div}
        sx={{
          position: "absolute",
          ...(isVertical
            ? {
                left: {
                  xs: `calc(100% + ${FACT_CALLOUT_OFFSET.xs}px)`,
                  sm: `calc(100% + ${FACT_CALLOUT_OFFSET.sm}px)`,
                  md: `calc(100% + ${FACT_CALLOUT_OFFSET.md}px)`,
                },
                transform: "translateY(50%)",
              }
            : {
                bottom: {
                  xs: `calc(100% + ${FACT_CALLOUT_OFFSET.xs}px)`,
                  sm: `calc(100% + ${FACT_CALLOUT_OFFSET.sm}px)`,
                  md: `calc(100% + ${FACT_CALLOUT_OFFSET.md}px)`,
                },
                transform: "translateX(-50%)",
              }),
          px: { xs: 1.5, md: 1.85 },
          py: { xs: 0.9, md: 1.15 },
          minWidth: { xs: 96, md: 120 },
          border: `1.5px solid ${alpha(accentColor, 0.9)}`,
          bgcolor: alpha("#000", 0.45),
          boxShadow: `0 0 20px ${alpha(accentColor, 0.4)}`,
          clipPath:
            "polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px))",
          pointerEvents: "none",
          zIndex: 2,
        }}
        style={
          isVertical
            ? { bottom: floatSpring.progress.to((v: number) => `${v}%`) }
            : { left: floatSpring.progress.to((v: number) => `${v}%`) }
        }
      >
        <Box
          sx={{
            display: "flex",
            gap: 0.4,
            mb: 0.5,
          }}
        >
          {Array.from({ length: 5 }, (_, i) => (
            <Box
              key={i}
              sx={{
                width: 9,
                height: 7,
                transform: "skewX(-20deg)",
                bgcolor: alpha(accentColor, 0.35 + i * 0.12),
              }}
            />
          ))}
        </Box>
        <Typography
          sx={{
            color: voteOptionTextColor,
            fontWeight: 800,
            lineHeight: 1,
            fontVariantNumeric: "tabular-nums",
            fontSize: { xs: "1.9rem", sm: "2.3rem", md: "2.75rem" },
            textShadow: `0 0 14px ${alpha(accentColor, 0.5)}`,
          }}
        >
          {livePercentLabel}%
        </Typography>
      </Box>
    </>
  );

  if (isVertical) {
    return (
      <Stack
        spacing={{ xs: 0.75, sm: 1, md: 1.25 }}
        alignItems="center"
        justifyContent="center"
        sx={{
          width: "100%",
          minHeight: { xs: "78vh", sm: "84vh", md: "88vh" },
          py: { xs: 1, md: 1.5 },
        }}
      >
        <FactEndLabel
          text={primaryText}
          voteOptionTextColor={voteOptionTextColor}
          accentColor={accentColor}
          connector="down"
        />
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            width: "100%",
            flex: 1,
            minHeight: 0,
          }}
        >
          <FactTrack
            orientation="vertical"
            fillUnits={liveFillUnits}
            barFillStyle={barFillStyle}
            accentColor={accentColor}
            callout={callout}
          />
        </Box>
        <FactEndLabel
          text={secondaryText}
          voteOptionTextColor={voteOptionTextColor}
          accentColor={accentColor}
          connector="up"
        />
      </Stack>
    );
  }

  return (
    <Stack
      spacing={{ xs: 1.5, md: 2 }}
      alignItems="center"
      justifyContent="center"
      sx={{
        width: "100%",
        minHeight: { xs: "50vh", md: "56vh" },
        py: { xs: 2, md: 3 },
        px: { xs: 0.5, md: 1 },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="center"
        spacing={{ xs: 1.25, md: 2 }}
        sx={{ width: "100%", maxWidth: 1280 }}
      >
        <FactEndLabel
          text={primaryText}
          voteOptionTextColor={voteOptionTextColor}
          accentColor={accentColor}
          connector="right"
        />
        <FactTrack
          orientation="horizontal"
          fillUnits={liveFillUnits}
          barFillStyle={barFillStyle}
          accentColor={accentColor}
          callout={callout}
        />
        <FactEndLabel
          text={secondaryText}
          voteOptionTextColor={voteOptionTextColor}
          accentColor={accentColor}
          connector="left"
        />
      </Stack>
    </Stack>
  );
}
