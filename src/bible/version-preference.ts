/**
 * The reader's selected Bible translation — a device-local preference in
 * AsyncStorage under "bible-reader-version" (same typed load/save approach as
 * reader-preferences-storage.ts).
 *
 * Kept in a tiny module-level store so every Bible screen sees the same value
 * and a change in the reader applies immediately, without a reload. The
 * stored value is read once per app session; until then `getBibleVersionSnapshot()`
 * returns null so screens can avoid briefly showing the wrong translation.
 * Missing or invalid stored values fall back to KJV.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_BIBLE_VERSION, isBibleVersionId } from "./bible-books";
import type { BibleVersionId } from "./types";

export const BIBLE_VERSION_STORAGE_KEY = "bible-reader-version";

let current: BibleVersionId | null = null;
let loading: Promise<BibleVersionId> | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

/** Reads the stored translation; KJV when missing, invalid or unreadable. */
export async function loadStoredBibleVersion(): Promise<BibleVersionId> {
  try {
    const raw = await AsyncStorage.getItem(BIBLE_VERSION_STORAGE_KEY);
    return isBibleVersionId(raw) ? raw : DEFAULT_BIBLE_VERSION;
  } catch {
    return DEFAULT_BIBLE_VERSION;
  }
}

/** Loads the stored preference into the store (once per session). Safe to call repeatedly — e.g. from the Bible start screen to warm it up. */
export function ensureBibleVersionLoaded(): Promise<BibleVersionId> {
  if (current) return Promise.resolve(current);
  if (!loading) {
    loading = loadStoredBibleVersion().then((version) => {
      // A choice made while the read was in flight wins over the stored value.
      if (!current) {
        current = version;
        emit();
      }
      return current;
    });
  }
  return loading;
}

/** The selected translation, or null until the stored preference has been read. */
export function getBibleVersionSnapshot(): BibleVersionId | null {
  return current;
}

export function subscribeToBibleVersion(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Selects a translation: applies immediately for every screen, then persists. Invalid ids are ignored. */
export async function setBibleVersion(version: BibleVersionId): Promise<void> {
  if (!isBibleVersionId(version)) return;
  if (current !== version) {
    current = version;
    emit();
  }
  try {
    await AsyncStorage.setItem(BIBLE_VERSION_STORAGE_KEY, version);
  } catch {
    // Not critical: the choice still applies for this session.
  }
}

/** Test-only: forget the in-memory state so a fresh session can be simulated. */
export function __resetBibleVersionStoreForTests() {
  current = null;
  loading = null;
  listeners.clear();
}
