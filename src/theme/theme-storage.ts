import AsyncStorage from "@react-native-async-storage/async-storage";
import { readStoredTheme, type ThemeName } from "./themes";

// The key predates the two-theme change and is kept so choices carry over.
const keyForChurch = (churchKey: string) => `member-theme-override:${churchKey}`;

/** The saved choice, rewriting one from an earlier version as it is read. */
export async function loadThemePreference(churchKey: string): Promise<ThemeName | null> {
  try {
    const value = await AsyncStorage.getItem(keyForChurch(churchKey));
    const theme = readStoredTheme(value);
    if (theme && theme !== value) await AsyncStorage.setItem(keyForChurch(churchKey), theme);
    return theme;
  } catch {
    return null;
  }
}

export async function saveThemePreference(churchKey: string, theme: ThemeName) {
  try {
    await AsyncStorage.setItem(keyForChurch(churchKey), theme);
  } catch {
    // The in-memory preference still applies for this session. A storage
    // failure must never make Appearance unusable or crash application boot.
  }
}
