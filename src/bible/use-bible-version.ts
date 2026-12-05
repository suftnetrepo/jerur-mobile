import { useEffect, useSyncExternalStore } from "react";
import { ensureBibleVersionLoaded, getBibleVersionSnapshot, setBibleVersion, subscribeToBibleVersion } from "./version-preference";
import type { BibleVersionId } from "./types";

/**
 * The reader's selected translation. `version` is null only until the stored
 * preference has been read (a few ms, once per app session) — callers render
 * no Scripture in that moment rather than flashing the wrong translation.
 */
export function useBibleVersion(): { version: BibleVersionId | null; setVersion: (version: BibleVersionId) => void } {
  const version = useSyncExternalStore(subscribeToBibleVersion, getBibleVersionSnapshot, getBibleVersionSnapshot);
  useEffect(() => {
    ensureBibleVersionLoaded();
  }, []);
  return { version, setVersion: setBibleVersion };
}
