export type Testament = "OT" | "NT";

/** The approved translations. KJV is the default. Generated data lives in src/bible/data (see scripts/generate-bible-data.mjs). */
export type BibleVersionId = "kjv" | "asv" | "web" | "ylt";

export interface BibleVersion {
  id: BibleVersionId;
  /** e.g. "KJV" — used in the reader badge, share text and notes. */
  abbreviation: string;
  /** e.g. "King James Version". */
  name: string;
}

export interface BibleBook {
  /** 1-66 (Genesis..Revelation). Matches the leading digits of BibleVerse.id. */
  number: number;
  name: string;
  /** File-safe name used for the per-book data files, e.g. "song-of-solomon". */
  slug: string;
  chapterCount: number;
  testament: Testament;
  /**
   * Book-grouping id carried over from the source dataset (key_english.js's
   * `g` field, e.g. groups books into Pentateuch/History/Wisdom/...).
   * Preserved for fidelity with the source.
   */
  group: number;
}

/**
 * One translation's text for one book, as generated:
 * chapters[chapter - 1][verse - 1] is the verse text, or null when the
 * translation legitimately omits that verse (see metadata.omittedVerses).
 */
export interface BibleBookText {
  version: BibleVersionId;
  book: number;
  chapters: (string | null)[][];
}

export interface BibleVerse {
  /** Stable id: book*1_000_000 + chapter*1_000 + verse (e.g. 1001001 = Genesis 1:1). */
  id: number;
  book: number;
  chapter: number;
  verse: number;
  text: string;
}

/** A verse position in a chapter; `text` is null when the translation omits that verse. */
export interface BibleVerseSlot {
  verse: number;
  text: string | null;
}

/** A single verse or an inclusive verse range within one chapter. */
export interface BibleReference {
  book: number;
  chapter: number;
  startVerse: number;
  endVerse: number;
}

/** Identifies a chapter without pulling in its verses — what the reader's prev/next navigation moves between. */
export interface ChapterRef {
  book: number;
  chapter: number;
}
