import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "transcript-font-size";
export const TRANSCRIPT_FONT_SIZES = [14, 16, 18, 20, 23, 26] as const;
const DEFAULT_INDEX = 1;

/** The reader's text size, remembered on this device. */
export function useTranscriptFontSize() {
  const [index, setIndex] = useState(DEFAULT_INDEX);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        const saved = TRANSCRIPT_FONT_SIZES.indexOf(Number(raw) as (typeof TRANSCRIPT_FONT_SIZES)[number]);
        if (saved >= 0) setIndex(saved);
      })
      .catch(() => {});
  }, []);

  const step = useCallback((by: 1 | -1) => {
    setIndex((current) => {
      const next = Math.min(TRANSCRIPT_FONT_SIZES.length - 1, Math.max(0, current + by));
      AsyncStorage.setItem(STORAGE_KEY, String(TRANSCRIPT_FONT_SIZES[next])).catch(() => {});
      return next;
    });
  }, []);

  return {
    fontSize: TRANSCRIPT_FONT_SIZES[index],
    canDecrease: index > 0,
    canIncrease: index < TRANSCRIPT_FONT_SIZES.length - 1,
    step,
  };
}
