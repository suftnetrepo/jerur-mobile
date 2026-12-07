/**
 * Display helpers for a hymn's notation, credits, copyright and disclaimers —
 * shared by the reader footer and share-text.ts so both always show the same
 * attribution. Pure functions, no React.
 *
 * Source values are shown as written. The only things dropped are values the
 * source itself marks as absent: "null" placeholders and a bare "None"
 * disclaimer.
 */
import type { Hymn, HymnCreditRole, HymnNotation } from "./types";

export interface HymnAttribution {
  words: string[];
  music: string[];
  arrangers: string[];
  /** Copyright statement lines, verbatim, without "null" placeholders. */
  copyright: string[];
  /** Disclaimer lines, verbatim; empty when the source says "None". */
  disclaimers: string[];
  scriptures: string[];
}

const isPlaceholder = (line: string) => /^null$/i.test(line.trim());

function namesFor(hymn: Hymn, role: HymnCreditRole): string[] {
  return hymn.credits.filter((credit) => credit.role === role).map((credit) => credit.name);
}

export function getHymnAttribution(hymn: Hymn): HymnAttribution {
  const disclaimers = hymn.disclaimers.filter((line) => !isPlaceholder(line));
  return {
    words: namesFor(hymn, "Lyricist"),
    music: namesFor(hymn, "Composer"),
    arrangers: namesFor(hymn, "Arranger"),
    copyright: hymn.copyright.statement.filter((line) => !isPlaceholder(line)),
    disclaimers: disclaimers.length === 1 && /^none$/i.test(disclaimers[0]) ? [] : disclaimers,
    scriptures: hymn.scriptures.map((scripture) => scripture.reference),
  };
}

/** Credit lines in reading order, e.g. ["Words: Heber, Reginald", "Music: Dykes, John Bacchus"]. Empty roles are omitted. */
export function formatCreditLines(attribution: HymnAttribution): string[] {
  const lines: string[] = [];
  if (attribution.words.length) lines.push(`Words: ${attribution.words.join("; ")}`);
  if (attribution.music.length) lines.push(`Music: ${attribution.music.join("; ")}`);
  if (attribution.arrangers.length) lines.push(`Arranged by: ${attribution.arrangers.join("; ")}`);
  return lines;
}

/**
 * Only the notation components the source actually records, labelled for
 * readers, e.g. ["Key of Eb", "4/4", "Begins on beat 1", "Starting note DO"].
 * Empty when nothing valid is recorded.
 */
export function formatNotationParts(notation: HymnNotation): string[] {
  const parts: string[] = [];
  if (notation.key) parts.push(`Key of ${notation.key}`);
  if (notation.timeSignature) parts.push(notation.timeSignature);
  if (notation.startingBeat) parts.push(`Begins on beat ${notation.startingBeat}`);
  if (notation.startingNote) parts.push(`Starting note ${notation.startingNote}`);
  return parts;
}

/**
 * What a merged hymn's other records say that the one shown doesn't: their
 * numbers, and any different title, arrangement or attribution. Empty for
 * hymns without duplicates.
 */
export function formatVersionLines(hymn: Hymn): string[] {
  if (!hymn.aliases?.length) return [];
  const describe = (source: Pick<Hymn, "notation" | "credits" | "disclaimers">, copyright: string[]) => {
    const attribution = getHymnAttribution({ ...hymn, ...source, copyright: { ...hymn.copyright, statement: copyright } });
    return [formatNotationParts(source.notation).join(" · "), ...formatCreditLines(attribution), ...attribution.copyright, ...attribution.disclaimers].filter(Boolean);
  };
  const shown = new Set(describe(hymn, hymn.copyright.statement));
  const lines = [`Also numbered ${hymn.aliases.join(", ")}`];
  for (const version of hymn.versions ?? []) {
    const differences = [
      ...(version.title !== hymn.title ? [`Titled “${version.title}”`] : []),
      ...describe(version, version.copyright).filter((part) => !shown.has(part)),
      ...version.notes.map((note) => `(${note})`),
    ];
    if (differences.length) lines.push(`${version.id}: ${differences.join("; ")}`);
  }
  return lines;
}
