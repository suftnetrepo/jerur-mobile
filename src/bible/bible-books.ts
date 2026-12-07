/**
 * Lightweight Bible metadata — the 66 books and the available translations.
 * Reads only src/bible/data/metadata.json (~7 KB); this module deliberately
 * never imports verse text, so the Bible start, book and chapter screens stay
 * instant. Verse text is loaded per book, on demand, by bible-lookup.ts.
 */
import metadata from "./data/metadata.json";
import type { BibleBook, BibleVersion, BibleVersionId } from "./types";

interface BibleMetadata {
  defaultVersion: BibleVersionId;
  versions: BibleVersion[];
  books: BibleBook[];
  /** Per translation, "book:chapter:verse" references that translation legitimately omits. */
  omittedVerses: Record<BibleVersionId, string[]>;
}

const METADATA = metadata as BibleMetadata;

const BOOKS_BY_NUMBER = new Map<number, BibleBook>(METADATA.books.map((book) => [book.number, book]));
const VERSIONS_BY_ID = new Map<string, BibleVersion>(METADATA.versions.map((version) => [version.id, version]));

/** All 66 books, Genesis -> Revelation, in canonical order. */
export function getBooks(): BibleBook[] {
  return METADATA.books;
}

export function getBook(bookNumber: number): BibleBook | undefined {
  return BOOKS_BY_NUMBER.get(bookNumber);
}

/** The approved translations in selector order (KJV, ASV, WEB, YLT). */
export function getBibleVersions(): readonly BibleVersion[] {
  return METADATA.versions;
}

export const DEFAULT_BIBLE_VERSION: BibleVersionId = METADATA.defaultVersion;

export function isBibleVersionId(value: unknown): value is BibleVersionId {
  return typeof value === "string" && VERSIONS_BY_ID.has(value);
}

/** The translation's metadata; falls back to the default for anything unknown. */
export function getBibleVersion(id: string | null | undefined): BibleVersion {
  return (id ? VERSIONS_BY_ID.get(id) : undefined) ?? VERSIONS_BY_ID.get(DEFAULT_BIBLE_VERSION)!;
}

/** True when the translation legitimately omits this verse (it has no text there). */
export function isVerseOmitted(version: BibleVersionId, book: number, chapter: number, verse: number): boolean {
  return METADATA.omittedVerses[version]?.includes(`${book}:${chapter}:${verse}`) ?? false;
}
