import { DEFAULT_THEME, THEMES, type AppColors, type ThemeName } from "./themes";

// Kept as a stable object so every existing `COLORS.*` call site remains
// source-compatible. ThemeProvider updates its values before remounting the
// app shell. Read it while rendering: a value copied at module load keeps the
// startup colours (tests/theme.test.mjs checks for that).
export const COLORS: AppColors = { ...THEMES[DEFAULT_THEME] };

// Reassigned in applyThemeColors() alongside COLORS itself, same
// live-binding-on-remount contract.
export let isDarkTheme = false;

const formFieldColors = (colors: AppColors) => ({
  background: colors.paperAlt,
  border: colors.chromeBorder,
  text: colors.ink,
  placeholder: colors.inkSoftest,
  label: colors.inkDeep,
});

// Stable object for fluent-styles inputs. Theme changes mutate this object
// alongside COLORS so every form gets an elevated dark surface, readable
// labels/text, and appropriately subdued placeholders without per-screen
// colour branches.
export const FORM_FIELD_COLORS = formFieldColors(COLORS);

// Cycling tones used for icon badges across list screens (fellowship,
// prayer times, service times) — mirrors the same "different tones per
// card" pattern used on the website, so cards don't all read identically.
export const ICON_TONES: Array<{ bg: string; fg: string }> = [];

export function applyThemeColors(theme: ThemeName) {
  Object.assign(COLORS, THEMES[theme]);
  Object.assign(FORM_FIELD_COLORS, formFieldColors(COLORS));
  isDarkTheme = theme === "dark";
  ICON_TONES.splice(0, ICON_TONES.length,
    { bg: COLORS.goldPale, fg: COLORS.goldDeep },
    { bg: COLORS.sageSoft, fg: COLORS.sage },
    { bg: `${COLORS.indigo}1A`, fg: COLORS.indigo },
    { bg: COLORS.paperAlt, fg: COLORS.goldDeep },
    { bg: COLORS.goldSoft, fg: COLORS.sage }
  );
}

applyThemeColors(DEFAULT_THEME);
