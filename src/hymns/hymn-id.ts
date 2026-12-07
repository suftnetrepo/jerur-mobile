/**
 * Hymn id parsing, normalisation and natural ordering.
 *
 * Hymn ids come from the source hymnal and are not plain integers:
 *   "001"     3-digit, zero-padded
 *   "1002"    4-digit
 *   "20014"   5-digit
 *   "008.15"  decimal variant of 008
 *   "20014A"  letter-suffixed variant (the base "20014" may not exist)
 *
 * So `Number(id)` cannot be used for sorting or lookup ("20014A" is NaN and
 * "008.15" would sort as 8.15 between 008 and 009 only by accident).
 *
 * This module is dependency-free on purpose: it is imported by the app
 * (via hymns-lookup.ts), by scripts/generate-hymns-data.mjs at build time
 * and by the tests, so all three agree on what an id is and how ids order.
 */

export interface HymnIdParts {
  /** Integer value of the leading digits, e.g. 8 for "008.15". */
  base: number;
  /** Numeric value of the decimal segment, e.g. 15 for "008.15"; null when absent. */
  decimal: number | null;
  /** Upper-cased alphabetical suffix, e.g. "A" for "20014A"; "" when absent. */
  suffix: string;
}

const ID_PATTERN = /^(\d+)(?:\.(\d+))?([A-Za-z]*)$/;

/** Minimum width the source hymnal pads base numbers to ("8" is written "008"). */
const MIN_BASE_DIGITS = 3;

/** Splits an id (or a user-typed hymn number) into its segments; null when it isn't id-shaped. */
export function parseHymnId(value: string): HymnIdParts | null {
  const match = ID_PATTERN.exec(value.trim());
  if (!match) return null;
  return {
    base: Number(match[1]),
    decimal: match[2] === undefined ? null : Number(match[2]),
    suffix: match[3].toUpperCase(),
  };
}

/** True when the input looks like a hymn number ("8", "008.15", "20014a") rather than title text. */
export function isHymnNumberQuery(value: string): boolean {
  return parseHymnId(value) !== null;
}

/**
 * Canonical id for a typed hymn number: leading zeros normalised to the
 * hymnal's 3-digit minimum, suffix upper-cased, decimal segment kept as typed.
 *   "8" -> "008", "0008" -> "008", "8.15" -> "008.15", "20014a" -> "20014A"
 * Returns null when the input isn't id-shaped.
 */
export function normaliseHymnNumber(value: string): string | null {
  const trimmed = value.trim();
  const match = ID_PATTERN.exec(trimmed);
  if (!match) return null;
  const base = String(Number(match[1])).padStart(MIN_BASE_DIGITS, "0");
  const decimal = match[2] === undefined ? "" : `.${match[2]}`;
  return `${base}${decimal}${match[3].toUpperCase()}`;
}

/**
 * Natural ordering: base number, then the plain hymn before its decimal
 * variants (in numeric order), then suffix ("" < "A" < "B").
 *   008 < 008.15 < 008.16 < 009 < ... < 999 < 1002 < 20014A < 20014B < 20015
 * Ids that aren't id-shaped sort after all valid ids, by plain string order,
 * so the comparator is total and deterministic for any input.
 */
export function compareHymnIds(a: string, b: string): number {
  const pa = parseHymnId(a);
  const pb = parseHymnId(b);
  if (!pa || !pb) {
    if (pa) return -1;
    if (pb) return 1;
    return a < b ? -1 : a > b ? 1 : 0;
  }
  if (pa.base !== pb.base) return pa.base - pb.base;
  const da = pa.decimal ?? -1;
  const db = pb.decimal ?? -1;
  if (da !== db) return da - db;
  if (pa.suffix !== pb.suffix) return pa.suffix < pb.suffix ? -1 : 1;
  // Same parsed value but different spelling (e.g. "8" vs "008"): fall back to string order.
  return a < b ? -1 : a > b ? 1 : 0;
}
