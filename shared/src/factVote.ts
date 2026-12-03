export const FACT_OPTION_COUNT = 2;

export const DEFAULT_FACT_OPTION_LABELS = ["Реальность", "Фейк"] as const;

export type FactProjectorOrientation = "vertical" | "horizontal";

export const DEFAULT_FACT_PROJECTOR_ORIENTATION: FactProjectorOrientation = "vertical";

export function normalizeFactProjectorOrientation(raw: unknown): FactProjectorOrientation {
  return raw === "horizontal" ? "horizontal" : "vertical";
}

/** Доля голосов за первый вариант (верх / лево), 0–100. */
export function computeFactPrimaryPercent(primaryCount: number, secondaryCount: number): number {
  const total = primaryCount + secondaryCount;
  if (total <= 0) return 0;
  return (primaryCount / total) * 100;
}

export function roundFactPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}
