import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { Appearance } from "react-native";
import { useSettings } from "../hooks/useChurchData";
import { useSelectedChurch } from "../church/SelectedChurchContext";
import { churchStorageId } from "../church/church-storage-id";
import { applyThemeColors, COLORS } from "./colors";
import { DEFAULT_THEME, awaitingChurchTheme, resolveTheme, type AppColors, type ThemeName } from "./themes";
import { loadThemePreference, saveThemePreference } from "./theme-storage";

type ThemeContextValue = {
  colors: AppColors;
  theme: ThemeName;
  isLoading: boolean;
  setTheme: (theme: ThemeName) => Promise<void>;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * Makes the app's theme the one native UI and libraries see (alerts,
 * keyboard, share sheet, fluent-styles popups), so none of them follows the
 * device's appearance.
 */
function applyTheme(theme: ThemeName) {
  applyThemeColors(theme);
  Appearance.setColorScheme(theme);
}

applyTheme(DEFAULT_THEME);

const THEME_WAIT_MS = 4000;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { church, isLoading: churchLoading } = useSelectedChurch();
  const settings = useSettings();
  const churchKey = churchStorageId(church);
  const externalId = church?.externalId;
  const [preference, setPreference] = useState<ThemeName | null>(null);
  const [loadedChurchKey, setLoadedChurchKey] = useState("");
  const [appliedTheme, setAppliedTheme] = useState<ThemeName>(DEFAULT_THEME);

  const [timedOut, setTimedOut] = useState(false);

  const theme = resolveTheme(preference, settings.data?.theme_id ?? church?.theme_id);

  // A connection that never answers must not hold the splash screen.
  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), THEME_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let current = true;
    if (!churchKey) {
      setPreference(null);
      setLoadedChurchKey("");
      return () => { current = false; };
    }

    loadThemePreference(churchKey, externalId).then((saved) => {
      if (!current) return;
      setPreference(saved);
      setLoadedChurchKey(churchKey);
    });

    return () => { current = false; };
  }, [churchKey, externalId]);

  useLayoutEffect(() => {
    applyTheme(theme);
    setAppliedTheme(theme);
  }, [theme]);

  const setTheme = useCallback(async (next: ThemeName) => {
    if (!churchKey) return;
    setPreference(next);
    await saveThemePreference(churchKey, next);
  }, [churchKey]);

  // The splash screen stays up until the choice and the church default are
  // known, so the app never appears in one theme and switches to the other.
  const isLoading = churchLoading
    || Boolean(churchKey && loadedChurchKey !== churchKey)
    || Boolean(churchKey && awaitingChurchTheme({ preference, settingsFetched: settings.isFetched, timedOut }));

  const value = useMemo<ThemeContextValue>(
    () => ({ colors: COLORS, theme: appliedTheme, isLoading, setTheme }),
    [appliedTheme, isLoading, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useMobileTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useMobileTheme must be used within ThemeProvider");
  return context;
}
