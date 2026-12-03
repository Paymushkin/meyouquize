/** Константы UI шкалы «факт» на проекторе. */
export const FACT_SEGMENT_COUNT = 20;
export const FACT_TRACK_THICKNESS = { xs: 96, sm: 120, md: 144 } as const;
/** Вертикаль: почти на всю высоту экрана (подписи сверху/снизу + отступы). */
export const FACT_TRACK_HEIGHT_VH = { xs: "58vh", sm: "64vh", md: "70vh" } as const;
/** Горизонталь: длина полосы. */
export const FACT_TRACK_LENGTH = { xs: 420, sm: 560, md: 720 } as const;
/** Только строки с px — число в MUI sx `gap` = theme.spacing (×8). */
export const FACT_SEGMENT_GAP = { xs: "5px", sm: "6px", md: "7px" } as const;
export const FACT_LABEL_MAX_WIDTH = { xs: 280, sm: 360, md: 440 } as const;
export const FACT_CALLOUT_OFFSET = { xs: 32, sm: 40, md: 48 } as const;
