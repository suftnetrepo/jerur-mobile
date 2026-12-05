/**
 * Remembers that the user dismissed the "hymn library updated" notice on
 * the hymn list. Device-local UI state, so AsyncStorage (same typed
 * load/save shape as reader-preferences-storage.ts).
 *
 * The key is versioned: a future library change can show a fresh notice by
 * bumping it, without clearing anyone's other preferences.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "hymns-library-update-notice-dismissed:v2";

export async function loadLibraryNoticeDismissed(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(STORAGE_KEY)) === "1";
  } catch {
    return false;
  }
}

export async function saveLibraryNoticeDismissed(): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // Not critical: worst case the notice shows again next time.
  }
}
