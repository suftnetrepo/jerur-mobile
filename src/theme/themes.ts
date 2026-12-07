/**
 * The app's two themes. The same two values are the whole contract with the
 * backend (jerur-next constants/mobileThemes.js, Church.theme_id).
 */
export const THEME_NAMES = ["light", "dark"] as const;

export type ThemeName = (typeof THEME_NAMES)[number];

export const DEFAULT_THEME: ThemeName = "light";

export type AppColors = {
  ink: string;
  inkSoft: string;
  inkSoftest: string;
  inkDeep: string;
  paper: string;
  paperAlt: string;
  paperAltSoft: string;
  paperSoft: string;
  paperSoftest: string;
  paperWarm: string;
  chrome: string;
  chromeBorder: string;
  indigo: string;
  indigoDeep: string;
  gold: string;
  goldDeep: string;
  goldPale: string;
  goldSoft: string;
  sage: string;
  sageSoft: string;
  border: string;
  white: string;
  onPrimary: string;
  error: string;
  errorLight: string;
};

export const THEMES: Record<ThemeName, AppColors> = {
  light: {
      ink: "#211F1C", inkSoft: "#6B675E", inkSoftest: "#A39D92", inkDeep: "#4B453A",
      paper: "#FCFBF7", paperAlt: "#F2ECDE", paperAltSoft: "#E9E6E1", paperSoft: "#F9F7F2",
      paperSoftest: "#FDFCF9", paperWarm: "#FDF9F2", chrome: "#F1F2F6", chromeBorder: "#E4E6EE",
      indigo: "#1B2340", indigoDeep: "#12172A", gold: "#D9A441", goldDeep: "#8C6420",
      goldPale: "#F4E3C1", goldSoft: "#F3EADF", sage: "#5E7052", sageSoft: "#E6EBDD",
      border: "rgba(33,31,28,0.12)",
      white: "#FFFFFF", onPrimary: "#FFFFFF", error: "#DC2626", errorLight: "#FEF2F2",
  },
  dark: {
      ink: "#F3F7F8", inkSoft: "#A9BBC1", inkSoftest: "#71868E", inkDeep: "#D6E2E5",
      paper: "#0D1B21", paperAlt: "#17282F", paperAltSoft: "#1C3038", paperSoft: "#08141A",
      paperSoftest: "#112128", paperWarm: "#102229", chrome: "#17262D", chromeBorder: "#3B5660",
      indigo: "#18B7B2", indigoDeep: "#0E817E", gold: "#52D7D2", goldDeep: "#75E4DF",
      goldPale: "#163D3E", goldSoft: "#102F31", sage: "#73C7A1", sageSoft: "#17372D",
      border: "rgba(218,236,240,0.14)", white: "#122229", onPrimary: "#FFFFFF",
      error: "#FF8178", errorLight: "#3A2021",
  },
};

/** The choices in Settings > Appearance. */
export const THEME_OPTIONS = [
  { name: "light", label: "Light", icon: "sun", description: "Warm, bright surfaces." },
  { name: "dark", label: "Dark", icon: "moon", description: "Dark surfaces with teal highlights." },
] as const;

export function isThemeName(value: unknown): value is ThemeName {
  return value === "light" || value === "dark";
}

/**
 * The member's own choice, else the church's default, else Light. The
 * device's system appearance plays no part.
 */
export function resolveTheme(preference: ThemeName | null, churchTheme: unknown): ThemeName {
  return preference ?? (isThemeName(churchTheme) ? churchTheme : DEFAULT_THEME);
}

/**
 * A saved preference. Earlier versions offered more themes (classic, ocean,
 * forest, ...); any of those becomes Light.
 */
export function readStoredTheme(value: string | null): ThemeName | null {
  if (!value) return null;
  return isThemeName(value) ? value : DEFAULT_THEME;
}
