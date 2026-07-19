/** Fixed authoring canvas — everything is designed at 1920×1080 and scaled. */
export const STAGE = { W: 1920, H: 1080 } as const;

/** SMPTE / EBU safe-area insets (px) on the 1920×1080 canvas. */
export const SAFE = {
  action: { x: 67, y: 38 },
  title: { x: 96, y: 54 },
} as const;

export const GRID = { cols: 24, gutter: 24, colW: 48 } as const;

export const REGION = {
  header: 96,
  ticker: 72,
  panelGap: 24,
  rail: 67,
} as const;

/** Hard minimum on-air text size in px @1080p. */
export const TYPE_MIN = 24;

export const SPACE = [4, 8, 16, 24, 32, 48, 64] as const;
