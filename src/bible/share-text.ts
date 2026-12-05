/**
 * Formats a verse reference / share message / note passage for the reader —
 * pure functions, no React, so they're easy to reason about independent of
 * any screen. The translation label (e.g. "KJV", "WEB") is always the one
 * the text was taken from, passed in by the caller.
 */
import type { BibleBook, BibleVerse } from "./types";

/** e.g. "John 3" (whole chapter), "John 3:16" (one verse), "John 3:16-18" (a range). */
export function formatVerseReference(
  book: BibleBook,
  chapter: number,
  verses: BibleVerse[],
  options?: { wholeChapter?: boolean }
): string {
  if (options?.wholeChapter || verses.length === 0) return `${book.name} ${chapter}`;
  const first = verses[0].verse;
  const last = verses[verses.length - 1].verse;
  return first === last ? `${book.name} ${chapter}:${first}` : `${book.name} ${chapter}:${first}-${last}`;
}

/**
 * e.g.
 *   "For God so loved the world..."
 *
 *   John 3:16 (WEB)
 *
 * For more than one verse, each line is prefixed with its verse number so
 * the passage stays legible once shared out of the app's own typography.
 */
export function formatShareText(
  book: BibleBook,
  chapter: number,
  verses: BibleVerse[],
  versionLabel: string,
  options?: { wholeChapter?: boolean },
): string {
  const reference = `${formatVerseReference(book, chapter, verses, options)} (${versionLabel})`;
  if (verses.length === 0) return reference;
  if (verses.length === 1) {
    return `"${verses[0].text}"\n\n${reference}`;
  }
  const body = verses.map((v) => `${v.verse} ${v.text}`).join("\n");
  return `${body}\n\n${reference}`;
}

/**
 * The passage block appended to a Bible Note (see
 * src/notes/marked-note.ts's appendToMarkedNote, which handles spacing
 * this block into the note's existing content) — reference and translation
 * on their own line, then the verse text, so it reads standalone inside the
 * note and keeps its translation label even if the reader later switches:
 *
 *   John 3:16 (KJV)
 *
 *   For God so loved the world...
 *
 * A range numbers each line so the passage stays legible on its own:
 *
 *   John 3:16-18 (WEB)
 *
 *   16. For God so loved the world...
 *   17. For God didn't send his Son...
 *   18. He who believes in him is not judged...
 */
export function formatNoteAppendText(book: BibleBook, chapter: number, verses: BibleVerse[], versionLabel: string): string {
  const reference = `${formatVerseReference(book, chapter, verses)} (${versionLabel})`;
  if (verses.length <= 1) {
    const text = verses[0]?.text ?? "";
    return `${reference}\n\n${text}`;
  }
  const body = verses.map((v) => `${v.verse}. ${v.text}`).join("\n");
  return `${reference}\n\n${body}`;
}
