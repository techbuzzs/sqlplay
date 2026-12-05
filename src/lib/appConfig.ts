export const themes = {
  "paper-light": "Paper Light",
  "terminal-dark": "Terminal Dark",
  "tactile-pop": "Tactile Pop",
  "editorial-warm": "Editorial Warm",
  "midnight-indigo": "Midnight Indigo",
} as const;

export type Theme = keyof typeof themes;

export const APP_CONFIG = {
  APP_ID: "65",
  APP_SLUG: "sqlplay",
  APP_NAME: "SQL Joins & Window Visualizer",
  APP_SHORT_NAME: "SQLPlay",
  APP_TAGLINE: "Visualize INNER, LEFT, RIGHT, FULL joins and ROW_NUMBER, RANK, LAG/LEAD window partitions interactively.",
  CATEGORY: "study",
  DEFAULT_THEME: "terminal-dark" as Theme,
};
