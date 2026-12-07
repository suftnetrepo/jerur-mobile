/**
 * Pure conversion logic: vendored Jerur Bible sources -> the app's per-book
 * Bible data (see src/bible/types.ts). No filesystem access; the CLI in
 * scripts/generate-bible-data.mjs does the I/O and the tests drive these
 * functions directly.
 *
 * Source row shape (t_<version>.js):  { field: [id, book, chapter, verse, text] }
 *   id = book * 1_000_000 + chapter * 1_000 + verse
 *
 * Versification: KJV's rows are the reference. Every other translation must
 * have exactly the same verse references except for the differences listed
 * in KNOWN_OMITTED_VERSES — anything else (a shifted, duplicated, extra or
 * missing verse) stops the build. Verse text is copied verbatim apart from
 * the documented WEB cleanup (cleanVerseText) and SOURCE_CORRECTIONS.
 */

export const SOURCE_FILES = Object.freeze(["t_kjv.js", "t_asv.js", "t_web.js", "t_ylt.js", "key_english.js", "bible_version_key.js"]);

/** The approved translations, in selector order. KJV is the default. BBE is deliberately excluded. */
export const VERSIONS = Object.freeze([
  { id: "kjv", file: "t_kjv.js", exportName: "KJV", code: "t_kjv" },
  { id: "asv", file: "t_asv.js", exportName: "ASV", code: "t_asv" },
  { id: "web", file: "t_web.js", exportName: "WEB", code: "t_web" },
  { id: "ylt", file: "t_ylt.js", exportName: "YLT", code: "t_ylt" },
]);
export const DEFAULT_VERSION = "kjv";

const THIRD_JOHN_1_15 = "3 John 1 has 14 verses in this translation; the source row is an empty \"[]\" placeholder";
const WEB_FOOTNOTE_ONLY = "WEB omits this verse from its main text; the source holds only a manuscript footnote";

/**
 * Verse references ("book:chapter:verse") that legitimately have no text in a
 * translation. They keep their numbering (shown as absent in the reader) and
 * are never filled from another translation. Every entry must really be
 * empty/absent in the source, and every empty/absent verse must be listed.
 */
export const KNOWN_OMITTED_VERSES = Object.freeze({
  kjv: { "64:1:15": THIRD_JOHN_1_15 },
  asv: { "64:1:15": THIRD_JOHN_1_15 },
  ylt: { "64:1:15": THIRD_JOHN_1_15 },
  web: {
    "42:17:36": `${WEB_FOOTNOTE_ONLY} (Luke 17:36)`,
    "44:8:37": `${WEB_FOOTNOTE_ONLY} (Acts 8:37)`,
    "44:15:34": `${WEB_FOOTNOTE_ONLY} (Acts 15:34)`,
    "44:24:7": `${WEB_FOOTNOTE_ONLY} (Acts 24:7)`,
    // WEB prints the doxology (KJV Romans 16:25-27) at the end of Romans 14: the source
    // row for 14:23 carries it verbatim with inline "(14:24)"…"(14:26)" markers, and
    // 16:25-27 hold only "{See Romans 14:23}" cross-references.
    "45:16:25": "WEB places this doxology at the end of Romans 14 (inside the 14:23 entry); the source holds only a cross-reference footnote (Romans 16:25)",
    "45:16:26": "WEB places this doxology at the end of Romans 14 (inside the 14:23 entry); the source holds only a cross-reference footnote (Romans 16:26)",
    "45:16:27": "WEB places this doxology at the end of Romans 14 (inside the 14:23 entry); the source holds only cross-reference footnotes (Romans 16:27)",
    "64:1:15": "3 John 1 has 14 verses in this translation; the source has no row for it",
  },
});

const PLACEHOLDER_TEXT = new Set(["", "[]"]);

/**
 * Verified transcription errors in the vendored sources, fixed one verse at a
 * time (the sources themselves stay as received). Only add an entry after
 * checking the reading against independent editions of that translation.
 */
export const SOURCE_CORRECTIONS = Object.freeze({
  // Galatians 2:20 — Bible Gateway and Bible Hub KJV both read "nevertheless".
  kjv: { "48:2:20": ["neverthless", "nevertheless"] },
});

export class BibleSourceError extends Error {
  constructor(message) {
    super(message);
    this.name = "BibleSourceError";
  }
}

/**
 * Evaluates a vendored `export const NAME = [...]` source file and returns
 * the array. Only ever called on files in assets/bible-sources whose SHA-256
 * has already been checked against sources.json (trusted, build-time only,
 * never shipped).
 */
export function parseExportedArray(text, exportName) {
  const marker = `export const ${exportName} = `;
  const start = text.indexOf(marker);
  if (start === -1) throw new BibleSourceError(`Could not find "${marker}"`);
  let literal = text.slice(start + marker.length).trim();
  if (literal.endsWith(";")) literal = literal.slice(0, -1);
  // eslint-disable-next-line no-new-func -- trusted, hash-verified local source; build time only.
  const value = new Function(`"use strict"; return (${literal});\n`)();
  if (!Array.isArray(value)) throw new BibleSourceError(`${exportName} is not an array`);
  return value;
}

/** "Song of Solomon" -> "song-of-solomon", "1 Samuel" -> "1-samuel". */
export function bookSlug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export const refKey = (book, chapter, verse) => `${book}:${chapter}:${verse}`;

/**
 * The only text transformation in the pipeline. KJV/ASV/YLT are returned
 * unchanged. WEB's source has three conversion artefacts, fixed here:
 *  - quotation marks stored as a literal backslash + quote (\")  ->  "
 *  - editorial footnotes inlined in braces ({TR adds ...}, {or, ...}) -> removed,
 *    together with the whitespace before them; where the note sat between two
 *    words ("the {TR adds "chief"}priests") a single space is kept between them
 *  - a stray HTML "&gt; " marker at the start of 117 Psalms (left where this
 *    source edition dropped the Psalm titles) -> removed
 * A verse that is nothing but a footnote becomes empty (an omitted verse).
 * Everything else, including the source's spacing, is kept as it is.
 */
export function cleanVerseText(versionId, raw) {
  if (versionId !== "web") return { text: raw, quotesUnescaped: 0, footnotesRemoved: [], titleMarkerRemoved: false };
  let quotesUnescaped = 0;
  const unescaped = raw.replace(/\\"/g, () => {
    quotesUnescaped++;
    return '"';
  });
  const footnotesRemoved = [];
  const text = unescaped
    .replace(/(\s*)\{([^{}]*)\}/g, (_match, space, note, offset, whole) => {
      footnotesRemoved.push(note);
      const next = whole[offset + _match.length] ?? "";
      // "the {note}priests" -> "the priests"; "hour{noon} he" / "saying, \"{note}What" -> no extra space.
      return space && /[A-Za-z0-9"'(]/.test(next) ? " " : "";
    })
    .trim();
  const titleMarkerRemoved = /^&gt;\s*/.test(text);
  return { text: titleMarkerRemoved ? text.replace(/^&gt;\s*/, "") : text, quotesUnescaped, footnotesRemoved, titleMarkerRemoved };
}

function validateBooks(keyEnglish) {
  if (keyEnglish.length !== 66) throw new BibleSourceError(`Expected 66 books in key_english.js, found ${keyEnglish.length}`);
  const slugs = new Set();
  return keyEnglish.map((raw, index) => {
    const book = { number: raw.b, name: raw.n, slug: bookSlug(String(raw.n ?? "")), chapterCount: raw.c, testament: raw.t, group: raw.g };
    if (book.number !== index + 1) throw new BibleSourceError(`Book order broken at position ${index + 1}: found book ${book.number}`);
    if (typeof book.name !== "string" || !book.name.trim()) throw new BibleSourceError(`Book ${book.number} has no name`);
    if (!Number.isInteger(book.chapterCount) || book.chapterCount < 1) throw new BibleSourceError(`Book ${book.name} has an invalid chapter count`);
    if (book.testament !== "OT" && book.testament !== "NT") throw new BibleSourceError(`Book ${book.name} has an invalid testament "${book.testament}"`);
    if (book.testament !== (book.number <= 39 ? "OT" : "NT")) throw new BibleSourceError(`Book ${book.name} is in the wrong testament`);
    if (slugs.has(book.slug)) throw new BibleSourceError(`Duplicate book slug "${book.slug}"`);
    slugs.add(book.slug);
    return book;
  });
}

function versionNames(versionKey) {
  return VERSIONS.map((v) => {
    const entry = versionKey.find((k) => k.code === v.code);
    if (!entry) throw new BibleSourceError(`bible_version_key.js has no entry for ${v.code}`);
    if (String(entry.short).toLowerCase() !== v.id) throw new BibleSourceError(`Version ${v.code} abbreviation "${entry.short}" does not match ${v.id}`);
    return { id: v.id, abbreviation: entry.short, name: entry.version };
  });
}

/** Parses and validates one translation's rows; returns references in source order with cleaned text. */
function readRows(versionId, rows, booksByNumber) {
  const out = [];
  let previousId = 0;
  rows.forEach((row, index) => {
    const f = row?.field;
    if (!Array.isArray(f) || f.length !== 5) throw new BibleSourceError(`${versionId}: row ${index} has an unexpected shape`);
    const [id, book, chapter, verse, raw] = f;
    if (![id, book, chapter, verse].every(Number.isInteger)) throw new BibleSourceError(`${versionId}: row ${index} has a non-integer reference`);
    if (id !== book * 1_000_000 + chapter * 1_000 + verse) throw new BibleSourceError(`${versionId}: row ${index} id ${id} does not match ${refKey(book, chapter, verse)}`);
    if (id <= previousId) throw new BibleSourceError(`${versionId}: ${refKey(book, chapter, verse)} is duplicated or out of order`);
    previousId = id;
    const bookInfo = booksByNumber.get(book);
    if (!bookInfo) throw new BibleSourceError(`${versionId}: ${refKey(book, chapter, verse)} has an unknown book`);
    if (chapter < 1 || chapter > bookInfo.chapterCount) throw new BibleSourceError(`${versionId}: ${refKey(book, chapter, verse)} is outside ${bookInfo.name}'s ${bookInfo.chapterCount} chapters`);
    if (verse < 1) throw new BibleSourceError(`${versionId}: ${refKey(book, chapter, verse)} has an invalid verse number`);
    if (typeof raw !== "string") throw new BibleSourceError(`${versionId}: ${refKey(book, chapter, verse)} text is not a string`);

    const cleaned = cleanVerseText(versionId, raw);
    const correction = SOURCE_CORRECTIONS[versionId]?.[refKey(book, chapter, verse)];
    const text = correction ? cleaned.text.replace(...correction) : cleaned.text;
    if (!PLACEHOLDER_TEXT.has(text)) {
      if (/[\\{}\u0000-\u001f�]/.test(text)) throw new BibleSourceError(`${versionId}: ${refKey(book, chapter, verse)} contains corrupted characters: ${JSON.stringify(text.slice(0, 80))}`);
      if (/&[#a-zA-Z0-9]+;|<\/?[a-zA-Z][^>]*>/.test(text)) throw new BibleSourceError(`${versionId}: ${refKey(book, chapter, verse)} contains HTML markup: ${JSON.stringify(text.slice(0, 80))}`);
      if (text !== text.trim()) throw new BibleSourceError(`${versionId}: ${refKey(book, chapter, verse)} has surrounding whitespace`);
    }
    out.push({ key: refKey(book, chapter, verse), book, chapter, verse, raw, text: PLACEHOLDER_TEXT.has(text) ? null : text, cleaned });
  });
  return out;
}

/**
 * Builds the whole library from parsed sources.
 * @param {{ keyEnglish: object[], versionKey: object[], rowsByVersion: Record<string, object[]> }} input
 * @param {{ omitted?: Record<string, Record<string, string>> }} [options]
 */
export function buildBible({ keyEnglish, versionKey, rowsByVersion }, { omitted = KNOWN_OMITTED_VERSES } = {}) {
  const books = validateBooks(keyEnglish);
  const booksByNumber = new Map(books.map((b) => [b.number, b]));
  const versions = versionNames(versionKey);

  for (const id of Object.keys(rowsByVersion)) {
    if (!VERSIONS.some((v) => v.id === id)) throw new BibleSourceError(`Unexpected translation "${id}" — only ${VERSIONS.map((v) => v.id).join(", ")} are approved`);
  }
  for (const v of VERSIONS) if (!rowsByVersion[v.id]) throw new BibleSourceError(`Missing source rows for ${v.id}`);

  // Reference versification: KJV's rows (including its placeholder rows).
  const reference = readRows("kjv", rowsByVersion.kjv, booksByNumber);
  const referenceKeys = new Set(reference.map((r) => r.key));
  const referenceByChapter = new Map();
  for (const r of reference) {
    const k = `${r.book}:${r.chapter}`;
    referenceByChapter.set(k, Math.max(referenceByChapter.get(k) ?? 0, r.verse));
  }
  for (const book of books) {
    for (let c = 1; c <= book.chapterCount; c++) {
      if (!referenceByChapter.has(`${book.number}:${c}`)) throw new BibleSourceError(`kjv: ${book.name} ${c} has no verses (chapter count mismatch)`);
    }
  }

  const textByVersion = {};
  const verseCounts = {};
  const report = { versions: {} };

  for (const v of VERSIONS) {
    const rows = v.id === "kjv" ? reference : readRows(v.id, rowsByVersion[v.id], booksByNumber);
    const listed = omitted[v.id] ?? {};
    const present = new Map();
    const placeholders = [];
    for (const r of rows) {
      if (!referenceKeys.has(r.key)) throw new BibleSourceError(`${v.id}: ${r.key} does not exist in the KJV versification (possible verse shift)`);
      if (r.text === null) placeholders.push(r.key);
      else present.set(r.key, r.text);
    }
    const rowKeys = new Set(rows.map((r) => r.key));
    const absent = [...referenceKeys].filter((k) => !rowKeys.has(k));
    const missing = [...placeholders, ...absent];
    const unlisted = missing.filter((k) => !(k in listed));
    if (unlisted.length) throw new BibleSourceError(`${v.id}: unexpected empty or missing verse(s): ${unlisted.slice(0, 10).join(", ")}${unlisted.length > 10 ? ` (+${unlisted.length - 10})` : ""}`);
    const notMissing = Object.keys(listed).filter((k) => !missing.includes(k));
    if (notMissing.length) throw new BibleSourceError(`${v.id}: listed as omitted but has text in the source: ${notMissing.join(", ")} — review KNOWN_OMITTED_VERSES`);

    // Assemble chapter arrays: index = verse - 1; omitted verses inside a chapter are null.
    const bookTexts = [];
    const counts = [];
    for (const book of books) {
      const chapters = [];
      for (let c = 1; c <= book.chapterCount; c++) {
        const max = referenceByChapter.get(`${book.number}:${c}`);
        const verses = [];
        for (let n = 1; n <= max; n++) {
          const key = refKey(book.number, c, n);
          if (!referenceKeys.has(key)) throw new BibleSourceError(`kjv: ${book.name} ${c}:${n} is missing from the reference versification (gap)`);
          verses.push(present.has(key) ? present.get(key) : null);
        }
        while (verses.length && verses[verses.length - 1] === null) verses.pop(); // trailing omitted verses aren't part of the chapter
        if (!verses.length) throw new BibleSourceError(`${v.id}: ${book.name} ${c} has no verses`);
        chapters.push(verses);
      }
      bookTexts.push({ book, chapters });
      counts.push(chapters.map((ch) => ch.length));
    }
    textByVersion[v.id] = bookTexts;
    verseCounts[v.id] = counts;

    const transformed = rows.filter((r) => r.cleaned.quotesUnescaped || r.cleaned.footnotesRemoved.length || r.cleaned.titleMarkerRemoved);
    report.versions[v.id] = {
      sourceRows: rows.length,
      versesWithText: present.size,
      omitted: missing.map((k) => ({ ref: k, reason: listed[k] })),
      cleanup: {
        versesChanged: transformed.length,
        quotesUnescaped: transformed.reduce((n, r) => n + r.cleaned.quotesUnescaped, 0),
        versesWithQuotesUnescaped: transformed.filter((r) => r.cleaned.quotesUnescaped).length,
        footnotesRemoved: transformed.reduce((n, r) => n + r.cleaned.footnotesRemoved.length, 0),
        versesWithFootnotesRemoved: transformed.filter((r) => r.cleaned.footnotesRemoved.length).length,
        psalmTitleMarkersRemoved: transformed.filter((r) => r.cleaned.titleMarkerRemoved).map((r) => r.key),
        footnotes: transformed
          .filter((r) => r.cleaned.footnotesRemoved.length)
          .map((r) => ({ ref: r.key, removed: r.cleaned.footnotesRemoved })),
      },
    };
  }

  return { books, versions, textByVersion, verseCounts, report };
}

const GENERATED_NOTICE = "AUTO-GENERATED by scripts/generate-bible-data.mjs from assets/bible-sources — do not edit by hand.";

/** Renders the library to output files keyed by path relative to the data dir. Pure and deterministic. */
export function renderBibleFiles({ books, versions, textByVersion, verseCounts }) {
  const files = new Map();
  const omittedVerses = Object.fromEntries(VERSIONS.map((v) => [v.id, Object.keys(KNOWN_OMITTED_VERSES[v.id] ?? {}).sort()]));
  files.set(
    "metadata.json",
    `${JSON.stringify({
      defaultVersion: DEFAULT_VERSION,
      versions,
      books: books.map((b) => ({ number: b.number, name: b.name, slug: b.slug, chapterCount: b.chapterCount, testament: b.testament, group: b.group })),
      omittedVerses,
    })}\n`,
  );
  files.set("verse-counts.json", `${JSON.stringify(Object.fromEntries(VERSIONS.map((v) => [v.id, verseCounts[v.id]])))}\n`);
  for (const v of VERSIONS) {
    for (const { book, chapters } of textByVersion[v.id]) {
      files.set(`${v.id}/${book.slug}.json`, `${JSON.stringify({ version: v.id, book: book.number, chapters })}\n`);
    }
  }

  const versionBlocks = VERSIONS.map((v) => {
    const lines = books.map((b) => `    ${b.number}: () => require("./${v.id}/${b.slug}.json"),`);
    return `  ${v.id}: {\n${lines.join("\n")}\n  },`;
  });
  files.set(
    "loaders.ts",
    [
      `// ${GENERATED_NOTICE}`,
      "//",
      "// One statically resolvable require() per translation per book, each wrapped",
      "// in a function: Metro bundles every book as its own module but only",
      "// evaluates it the first time it is required, so opening a chapter loads",
      "// just that book of that translation — never a whole Bible.",
      'import type { BibleBookText, BibleVersionId } from "../types";',
      "",
      "export type BibleBookLoader = () => BibleBookText;",
      "",
      "export const BIBLE_BOOK_LOADERS: Readonly<Record<BibleVersionId, Readonly<Record<number, BibleBookLoader>>>> = {",
      ...versionBlocks,
      "};",
      "",
    ].join("\n"),
  );
  return files;
}
