import { useCallback, useEffect, useState } from "react";
import { loadReaderFontSize, saveReaderFontSize } from "./reader-preferences-storage";
import { DEFAULT_READER_FONT_SIZE, READER_FONT_SIZES, isReaderFontSize, stepReaderFontSize } from "./reader-font-sizes";

export { DEFAULT_READER_FONT_SIZE, READER_FONT_SIZES } from "./reader-font-sizes";

/**
 * Persisted hymn reader font size. No loading spinner: this is a local
 * preference (AsyncStorage read is a few ms, not a network call) — the
 * hook renders with DEFAULT_READER_FONT_SIZE until the stored value (if
 * any) resolves, then updates in place.
 */
export function useReaderFontSize() {
  const [fontSize, setFontSizeState] = useState<number>(DEFAULT_READER_FONT_SIZE);

  useEffect(() => {
    let isMounted = true;
    loadReaderFontSize().then((stored) => {
      if (isMounted && isReaderFontSize(stored)) {
        setFontSizeState(stored);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const setFontSize = useCallback((size: number) => {
    setFontSizeState(size);
    saveReaderFontSize(size);
  }, []);

  const increase = useCallback(() => {
    setFontSizeState((current) => {
      const next = stepReaderFontSize(current, "increase");
      saveReaderFontSize(next);
      return next;
    });
  }, []);

  const decrease = useCallback(() => {
    setFontSizeState((current) => {
      const next = stepReaderFontSize(current, "decrease");
      saveReaderFontSize(next);
      return next;
    });
  }, []);

  const reset = useCallback(() => setFontSize(DEFAULT_READER_FONT_SIZE), [setFontSize]);

  return {
    fontSize,
    setFontSize,
    increase,
    decrease,
    reset,
    canIncrease: fontSize < READER_FONT_SIZES[READER_FONT_SIZES.length - 1],
    canDecrease: fontSize > READER_FONT_SIZES[0],
  };
}
