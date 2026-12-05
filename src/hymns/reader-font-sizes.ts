/**
 * Hymn reader font-size scale and stepping — pure logic behind
 * use-reader-font-size.ts, kept separate so it can be tested without React.
 * Same step scale as the Bible reader (src/bible/use-reader-font-size.ts).
 */
export const READER_FONT_SIZES = [15, 17, 19, 21, 23, 25] as const;
export const DEFAULT_READER_FONT_SIZE = 19;

/** True only for a size on the scale — anything else stored (corrupt, legacy) is ignored. */
export function isReaderFontSize(value: unknown): value is number {
  return typeof value === "number" && (READER_FONT_SIZES as readonly number[]).includes(value);
}

/** The next size up or down the scale, clamped at either end. */
export function stepReaderFontSize(current: number, direction: "increase" | "decrease"): number {
  if (direction === "increase") return READER_FONT_SIZES.find((size) => size > current) ?? current;
  return [...READER_FONT_SIZES].reverse().find((size) => size < current) ?? current;
}
