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
  /** Text and icons on a gold surface. */
  onAccent: string;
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
      white: "#FFFFFF", onPrimary: "#FFFFFF", onAccent: "#1B2340", error: "#DC2626", errorLight: "#FEF2F2",
  },
  // Navy and warm neutrals with the same gold as Light. `indigo` is the
  // primary action colour: here a deeper gold, legible both as text on navy
  // and behind white button labels.
  dark: {
      ink: "#F4F3EF", inkSoft: "#B6B9C8", inkSoftest: "#7C8199", inkDeep: "#DEDFE8",
      paper: "#12172A", paperAlt: "#1E2540", paperAltSoft: "#252D4B", paperSoft: "#0C1020",
      paperSoftest: "#161C31", paperWarm: "#171C30", chrome: "#1C2239", chromeBorder: "#3A4364",
      indigo: "#A87F30", indigoDeep: "#232C52", gold: "#D9A441", goldDeep: "#EBC16B",
      goldPale: "#3B311D", goldSoft: "#2B2519", sage: "#9DBB8A", sageSoft: "#222F24",
      border: "rgba(226,228,240,0.14)", white: "#181E34", onPrimary: "#FFFFFF", onAccent: "#12172A",
      error: "#FF8178", errorLight: "#3A2021",
  },
};

/** The choices in Settings > Appearance. */
export const THEME_OPTIONS = [
  { name: "light", label: "Light", icon: "sun", description: "Warm, bright surfaces." },
  { name: "dark", label: "Dark", icon: "moon", description: "Navy surfaces with gold highlights." },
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
 * Whether startup should still hold the splash screen for the church's default
 * theme. Only the first answer counts: react-query reports a retry after a
 * failed fetch as loading again, and waiting on that kept an offline app on
 * the splash screen for good.
 */
export function awaitingChurchTheme(state: {
  preference: ThemeName | null;
  settingsFetched: boolean;
  timedOut: boolean;
}): boolean {
  return state.preference === null && !state.settingsFetched && !state.timedOut;
}

/**
 * A saved preference. Earlier versions offered more themes (classic, ocean,
 * forest, ...); any of those becomes Light.
 */
export function readStoredTheme(value: string | null): ThemeName | null {
  if (!value) return null;
  return isThemeName(value) ? value : DEFAULT_THEME;
}
