/**
 * The real generated Bible library (src/bible/data) against the vendored,
 * hash-pinned sources (assets/bible-sources): what's on disk is exactly what
 * the generator produces, KJV/ASV/YLT text is byte-identical to the source
 * (bar one listed KJV correction),
 * WEB differs only by the documented cleanup, and every gap is a listed,
 * explained omission.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { KNOWN_OMITTED_VERSES, VERSIONS, buildBible, cleanVerseText, renderBibleFiles } from "../scripts/lib/bible-source.mjs";
import { parseSources, readVendoredSources } from "../scripts/generate-bible-data.mjs";

const DATA_DIR = path.resolve("src/bible/data");
const parsed = parseSources(readVendoredSources(path.resolve("assets/bible-sources")));
const lib = buildBible(parsed);
const rendered = renderBibleFiles(lib);
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, rel), "utf8"));

test("generated files on disk match the generator output exactly", () => {
  for (const [rel, content] of rendered) {
    assert.equal(fs.readFileSync(path.join(DATA_DIR, rel), "utf8"), content, rel);
  }
});

test("exactly 264 book files: 66 books x KJV, ASV, WEB, YLT — and no BBE", () => {
  const dirs = fs.readdirSync(DATA_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  assert.deepEqual(dirs, ["asv", "kjv", "web", "ylt"]);
  let total = 0;
  for (const dir of dirs) {
    const files = fs.readdirSync(path.join(DATA_DIR, dir)).sort();
    assert.equal(files.length, 66, dir);
    assert.deepEqual(files, lib.books.map((b) => `${b.slug}.json`).sort(), dir);
    total += files.length;
  }
  assert.equal(total, 264);
  assert.ok(!fs.existsSync(path.join(DATA_DIR, "bbe")));
  assert.ok(!fs.existsSync(path.join(DATA_DIR, "kjv.json")), "legacy single-file KJV removed");
});

test("metadata: 66 canonical books, chapter counts, four translations, KJV default", () => {
  const metadata = readJson("metadata.json");
  assert.equal(metadata.defaultVersion, "kjv");
  assert.deepEqual(metadata.versions.map((v) => v.id), ["kjv", "asv", "web", "ylt"]);
  assert.deepEqual(metadata.versions.map((v) => v.abbreviation), ["KJV", "ASV", "WEB", "YLT"]);
  assert.equal(metadata.books.length, 66);
  assert.deepEqual(metadata.books.map((b) => b.number), Array.from({ length: 66 }, (_, i) => i + 1));
  assert.equal(metadata.books[0].name, "Genesis");
  assert.equal(metadata.books[18].name, "Psalms");
  assert.equal(metadata.books[18].chapterCount, 150);
  assert.equal(metadata.books[65].name, "Revelation");
  assert.equal(metadata.books.reduce((n, b) => n + b.chapterCount, 0), 1189);
  assert.equal(metadata.books.filter((b) => b.testament === "OT").length, 39);
  for (const v of VERSIONS) assert.deepEqual(metadata.omittedVerses[v.id], Object.keys(KNOWN_OMITTED_VERSES[v.id]).sort());
});

test("every book file holds its own translation, book and chapter count", () => {
  const counts = readJson("verse-counts.json");
  for (const v of VERSIONS) {
    for (const book of lib.books) {
      const data = readJson(`${v.id}/${book.slug}.json`);
      assert.equal(data.version, v.id);
      assert.equal(data.book, book.number);
      assert.equal(data.chapters.length, book.chapterCount, `${v.id} ${book.name}`);
      assert.deepEqual(data.chapters.map((c) => c.length), counts[v.id][book.number - 1], `${v.id} ${book.name} verse counts`);
    }
  }
});

/** Every source row's position in the generated arrays, compared with its (expected) text. */
function compareWithSource(versionId, expectText) {
  const books = new Map(lib.books.map((b) => [b.number, readJson(`${versionId}/${b.slug}.json`)]));
  const omitted = KNOWN_OMITTED_VERSES[versionId];
  let withText = 0;
  for (const { field: [, b, c, v, raw] } of parsed.rowsByVersion[versionId]) {
    const actual = books.get(b).chapters[c - 1][v - 1] ?? null;
    if (`${b}:${c}:${v}` in omitted) {
      assert.equal(actual, null, `${versionId} ${b}:${c}:${v} should be omitted`);
    } else {
      assert.equal(actual, expectText(raw), `${versionId} ${b}:${c}:${v}`);
      withText++;
    }
  }
  return withText;
}

test("KJV, ASV and YLT text is identical to the source, verse for verse", () => {
  for (const id of ["kjv", "asv", "ylt"]) {
    // The one verified source correction (Galatians 2:20), nothing else.
    const expected = (raw) => (id === "kjv" ? raw.replace("neverthless", "nevertheless") : raw);
    assert.equal(compareWithSource(id, expected), 31102, id);
  }
});

test("KJV keeps known verses exactly", () => {
  const john = readJson("kjv/john.json");
  assert.equal(john.chapters[2][15], "For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.");
  assert.equal(readJson("kjv/psalms.json").chapters[118].length, 176);
  assert.equal(readJson("kjv/genesis.json").chapters[0][0], "In the beginning God created the heaven and the earth.");
});

test("WEB equals the cleaned source, with the documented cleanup counts", () => {
  assert.equal(compareWithSource("web", (raw) => cleanVerseText("web", raw).text), 31095);
  const cleanup = lib.report.versions.web.cleanup;
  assert.equal(cleanup.quotesUnescaped, 7987);
  assert.equal(cleanup.versesWithQuotesUnescaped, 4642);
  assert.equal(cleanup.footnotesRemoved, 355);
  assert.equal(cleanup.versesWithFootnotesRemoved, 330);
  assert.equal(cleanup.psalmTitleMarkersRemoved.length, 117);
  assert.ok(cleanup.psalmTitleMarkersRemoved.every((ref) => /^19:\d+:1$/.test(ref)), "markers only at the start of Psalms");
  for (const v of VERSIONS.filter((x) => x.id !== "web")) {
    assert.equal(lib.report.versions[v.id].cleanup.versesChanged, 0, v.id);
  }
});

test("no generated verse text is empty, padded or carries source artefacts", () => {
  for (const v of VERSIONS) {
    for (const book of lib.books) {
      for (const [ci, chapter] of readJson(`${v.id}/${book.slug}.json`).chapters.entries()) {
        for (const [vi, text] of chapter.entries()) {
          const where = `${v.id} ${book.name} ${ci + 1}:${vi + 1}`;
          if (text === null) {
            assert.ok(`${book.number}:${ci + 1}:${vi + 1}` in KNOWN_OMITTED_VERSES[v.id], `${where} is null but not a known omission`);
            continue;
          }
          assert.ok(text.length > 0 && text === text.trim(), where);
          assert.doesNotMatch(text, /[\\{}\u0000-\u001f�]|^\[\]$|&[#a-zA-Z0-9]+;|<\/?[a-zA-Z]/, where);
        }
      }
    }
  }
});

test("known differences between translations are explicit", () => {
  const web = (slug) => readJson(`web/${slug}.json`);
  // Footnote-only WEB verses keep their slot (shown as absent), never borrowed text.
  assert.equal(web("luke").chapters[16][35], null);
  assert.equal(web("acts").chapters[7][36], null);
  assert.equal(web("acts").chapters[14][33], null);
  assert.equal(web("acts").chapters[23][6], null);
  // Romans 16:25-27 sit at the end of Romans 14 in WEB; chapter 16 ends at verse 24.
  assert.equal(web("romans").chapters[15].length, 24);
  assert.equal(readJson("kjv/romans.json").chapters[15].length, 27);
  // 3 John 1 has 14 verses in every translation (the 15th row is an empty placeholder).
  for (const v of VERSIONS) assert.equal(readJson(`${v.id}/3-john.json`).chapters[0].length, 14, v.id);
  // Nothing beyond the KJV versification, and no verse moved.
  assert.equal(lib.report.versions.kjv.omitted.length, 1);
  assert.equal(lib.report.versions.web.omitted.length, 8);
});

test("WEB cleanup removes notes only: every source word is kept, in order", () => {
  // Compare word sequences, ignoring only where a removed note left spacing next to punctuation.
  const words = (t) => t.replace(/\s+([,.;:!?'")\]])/g, "$1").replace(/(^|\s)"\s+/g, '$1"').split(/\s+/).filter(Boolean);
  const books = new Map(lib.books.map((b) => [b.number, readJson(`web/${b.slug}.json`)]));
  let compared = 0;
  for (const { field: [, b, c, v, raw] } of parsed.rowsByVersion.web) {
    const text = books.get(b).chapters[c - 1][v - 1];
    if (text == null) continue;
    const source = raw.replace(/\{[^{}]*\}/g, " ").replace(/\\"/g, '"').replace(/^&gt;/, "");
    assert.deepEqual(words(text).join(" ").replace(/"\s/g, '"'), words(source).join(" ").replace(/"\s/g, '"'), `web ${b}:${c}:${v}`);
    compared++;
  }
  assert.equal(compared, 31095);
  const luke20 = books.get(42).chapters[19];
  assert.ok(luke20[0].endsWith("that the priests and scribes came to him with the elders."));
  assert.ok(luke20[8].includes('"A man planted a vineyard'));
  assert.ok(books.get(66).chapters[4][13].includes("The elders fell down"));
  assert.equal(books.get(19).chapters[2][0], "Yahweh, how my adversaries have increased! Many are those who rise up against me.");
});

// Digest of the KJV text the app shipped before this change (legacy src/bible/data/kjv.json at
// commit 4ec465e): every verse with text, in canonical order, each followed by "\n".
const LEGACY_KJV_DIGEST = "18a5995e1476f9cf50a8588e6156171d1ae0bd51e52bef997f12af186619ac3e";

test("KJV is identical to the previously shipped text apart from Galatians 2:20", () => {
  const hash = createHash("sha256");
  for (const book of lib.books) {
    for (const chapter of readJson(`kjv/${book.slug}.json`).chapters) {
      // Undo the one correction so every other character is still pinned.
      const shipped = (text) => (text.startsWith("I am crucified with Christ:") ? text.replace("nevertheless", "neverthless") : text);
      for (const text of chapter) if (text !== null) hash.update(`${shipped(text)}\n`);
    }
  }
  assert.equal(hash.digest("hex"), LEGACY_KJV_DIGEST);
});
