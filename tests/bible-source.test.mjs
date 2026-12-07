/**
 * The Bible build pipeline (scripts/lib/bible-source.mjs) against small
 * synthetic sources, so every validation rule can be triggered deliberately:
 * WEB cleanup, explicit omissions, verse shifts, duplicates, corruption,
 * unapproved translations (BBE) and deterministic output.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  BibleSourceError,
  VERSIONS,
  bookSlug,
  buildBible,
  cleanVerseText,
  parseExportedArray,
  renderBibleFiles,
} from "../scripts/lib/bible-source.mjs";
import { readVendoredSources } from "../scripts/generate-bible-data.mjs";

// ---- Synthetic sources ------------------------------------------------------

const BOOK_NAMES = Array.from({ length: 66 }, (_, i) => (i === 0 ? "Genesis" : i === 21 ? "Song of Solomon" : i === 8 ? "1 Samuel" : `Book ${i + 1}`));

function keyEnglish() {
  return BOOK_NAMES.map((n, i) => ({ b: i + 1, n, t: i < 39 ? "OT" : "NT", g: 1, c: i === 0 ? 2 : 1 }));
}

const VERSION_KEY = [
  { code: "t_kjv", short: "KJV", version: "King James Version" },
  { code: "t_asv", short: "ASV", version: "American Standard-ASV1901" },
  { code: "t_web", short: "WEB", version: "World English Bible" },
  { code: "t_ylt", short: "YLT", version: "Young's Literal Translation" },
  { code: "t_bbe", short: "BBE", version: "Bible in Basic English" },
];

const row = (b, c, v, text) => ({ field: [b * 1_000_000 + c * 1_000 + v, b, c, v, text] });

/** Genesis has 2 chapters of 3 verses; every other book 1 chapter of 2 verses. */
function rows(version, overrides = {}) {
  const out = [];
  for (const { b, c } of keyEnglish()) {
    for (let ch = 1; ch <= c; ch++) {
      const verses = b === 1 ? 3 : 2;
      for (let v = 1; v <= verses; v++) {
        const key = `${b}:${ch}:${v}`;
        if (key in overrides && overrides[key] === undefined) continue; // row absent
        out.push(row(b, ch, v, overrides[key] ?? `${version} ${key}`));
      }
    }
  }
  return out;
}

function sources(overridesByVersion = {}) {
  return {
    keyEnglish: keyEnglish(),
    versionKey: VERSION_KEY,
    rowsByVersion: Object.fromEntries(VERSIONS.map((v) => [v.id, rows(v.id, overridesByVersion[v.id])])),
  };
}

const NO_OMISSIONS = { omitted: { kjv: {}, asv: {}, web: {}, ylt: {} } };

// ---- cleanVerseText ---------------------------------------------------------

test("WEB cleanup unescapes quotes and removes brace footnotes", () => {
  const result = cleanVerseText("web", 'He said, \\"Peace.\\" {TR adds \\"amen\\"} Go {or, depart}.');
  assert.equal(result.text, 'He said, "Peace." Go.');
  assert.equal(result.quotesUnescaped, 4);
  assert.deepEqual(result.footnotesRemoved, ['TR adds "amen"', "or, depart"]);
});

test("a footnote-only WEB verse becomes empty", () => {
  assert.equal(cleanVerseText("web", "{See Romans 14:23}").text, "");
});

test("KJV, ASV and YLT text is never transformed", () => {
  const raw = 'Odd \\"text\\" {kept} as-is ';
  for (const id of ["kjv", "asv", "ylt"]) {
    assert.deepEqual(cleanVerseText(id, raw), { text: raw, quotesUnescaped: 0, footnotesRemoved: [], titleMarkerRemoved: false });
    assert.equal(cleanVerseText(id, "&gt; text").text, "&gt; text");
  }
});

test("removing a footnote between two words keeps them apart", () => {
  assert.equal(cleanVerseText("web", 'that the {TR adds \\"chief\\"}priests and scribes').text, "that the priests and scribes");
  assert.equal(cleanVerseText("web", '\\"A {NU and TR add \\"certain\\"}man planted').text, '"A man planted');
  assert.equal(cleanVerseText("web", "{TR adds this.}By examining him").text, "By examining him");
  assert.equal(cleanVerseText("web", 'saying, \\"{TR adds \\"I am\\"}What you see').text, 'saying, "What you see');
  assert.equal(cleanVerseText("web", "the sixth hour{noon} there was darkness").text, "the sixth hour there was darkness");
  assert.equal(cleanVerseText("web", "your seed {or, offspring}. He built").text, "your seed. He built");
  assert.equal(cleanVerseText("web", "forever and ever.  {}").text, "forever and ever.");
});

test("WEB's stray Psalm-title marker is removed, nothing else", () => {
  const result = cleanVerseText("web", "&gt; Yahweh, how my adversaries have increased!");
  assert.equal(result.text, "Yahweh, how my adversaries have increased!");
  assert.equal(result.titleMarkerRemoved, true);
  assert.equal(cleanVerseText("web", "Plain verse.").titleMarkerRemoved, false);
});

test("book slugs are file-safe", () => {
  assert.equal(bookSlug("Song of Solomon"), "song-of-solomon");
  assert.equal(bookSlug("1 Samuel"), "1-samuel");
});

test("parseExportedArray reads an exported array literal", () => {
  assert.deepEqual(parseExportedArray('export const KJV = [{"field":[1,2]}];\n', "KJV"), [{ field: [1, 2] }]);
  assert.throws(() => parseExportedArray("const X = [];", "KJV"), BibleSourceError);
  assert.throws(() => parseExportedArray("export const KJV = {};", "KJV"), BibleSourceError);
});

// ---- buildBible -------------------------------------------------------------

test("builds aligned chapter arrays for all four translations", () => {
  const lib = buildBible(sources(), NO_OMISSIONS);
  assert.deepEqual(lib.versions.map((v) => v.abbreviation), ["KJV", "ASV", "WEB", "YLT"]);
  assert.equal(lib.books.length, 66);
  assert.equal(lib.books[21].slug, "song-of-solomon");
  for (const v of VERSIONS) {
    const genesis = lib.textByVersion[v.id][0];
    assert.deepEqual(genesis.chapters[1], [`${v.id} 1:2:1`, `${v.id} 1:2:2`, `${v.id} 1:2:3`]);
    assert.deepEqual(lib.verseCounts[v.id][0], [3, 3]);
  }
});

test("listed omissions become null mid-chapter and are dropped at the end", () => {
  const omitted = { kjv: {}, asv: {}, ylt: { "1:1:3": "trailing placeholder" }, web: { "1:1:2": "footnote only", "2:1:2": "absent row" } };
  const lib = buildBible(
    sources({ web: { "1:1:2": "{TR adds this}", "2:1:2": undefined }, ylt: { "1:1:3": "[]" } }),
    { omitted },
  );
  assert.deepEqual(lib.textByVersion.web[0].chapters[0], ["web 1:1:1", null, "web 1:1:3"]);
  assert.deepEqual(lib.textByVersion.web[1].chapters[0], ["web 2:1:1"]);
  assert.deepEqual(lib.textByVersion.ylt[0].chapters[0], ["ylt 1:1:1", "ylt 1:1:2"]);
  assert.equal(lib.verseCounts.web[1][0], 1);
  assert.equal(lib.verseCounts.ylt[0][0], 2);
  assert.deepEqual(lib.report.versions.web.omitted.map((o) => o.ref).sort(), ["1:1:2", "2:1:2"]);
  assert.equal(lib.report.versions.web.cleanup.footnotesRemoved, 1);
});

test("never fills a missing verse from another translation", () => {
  const omitted = { kjv: {}, asv: { "5:1:1": "test" }, web: {}, ylt: {} };
  const lib = buildBible(sources({ asv: { "5:1:1": "" } }), { omitted });
  assert.equal(lib.textByVersion.asv[4].chapters[0][0], null);
  assert.equal(lib.textByVersion.kjv[4].chapters[0][0], "kjv 5:1:1");
});

test("rejects an unexpected empty or missing verse", () => {
  assert.throws(() => buildBible(sources({ asv: { "3:1:1": "" } }), NO_OMISSIONS), /asv: unexpected empty or missing verse\(s\): 3:1:1/);
  assert.throws(() => buildBible(sources({ web: { "3:1:2": undefined } }), NO_OMISSIONS), /web: unexpected empty or missing verse\(s\): 3:1:2/);
  assert.throws(() => buildBible(sources({ web: { "3:1:2": "{only a footnote}" } }), NO_OMISSIONS), /web: unexpected empty/);
});

test("rejects an omission that actually has text", () => {
  const omitted = { kjv: {}, asv: {}, web: { "3:1:1": "stale" }, ylt: {} };
  assert.throws(() => buildBible(sources(), { omitted }), /listed as omitted but has text in the source: 3:1:1/);
});

test("rejects references outside the KJV versification (verse shift)", () => {
  const s = sources();
  s.rowsByVersion.ylt.push(row(66, 1, 3, "extra"));
  assert.throws(() => buildBible(s, NO_OMISSIONS), /ylt: 66:1:3 does not exist in the KJV versification/);
});

test("rejects duplicated, out-of-order and malformed rows", () => {
  const dup = sources();
  dup.rowsByVersion.asv.splice(3, 0, dup.rowsByVersion.asv[2]);
  assert.throws(() => buildBible(dup, NO_OMISSIONS), /duplicated or out of order/);

  const badId = sources();
  badId.rowsByVersion.web[0] = { field: [1001002, 1, 1, 1, "x"] };
  assert.throws(() => buildBible(badId, NO_OMISSIONS), /id 1001002 does not match 1:1:1/);

  const badChapter = sources();
  badChapter.rowsByVersion.kjv.push(row(66, 2, 1, "x"));
  assert.throws(() => buildBible(badChapter, NO_OMISSIONS), /outside .* 1 chapters/);

  const shape = sources();
  shape.rowsByVersion.kjv[0] = { field: [1001001, 1, 1, 1] };
  assert.throws(() => buildBible(shape, NO_OMISSIONS), /unexpected shape/);
});

test("rejects corrupted text", () => {
  for (const bad of ["broken \\ slash", "left {brace", "control\u0001char", "replacement �", " leading space"]) {
    assert.throws(() => buildBible(sources({ asv: { "2:1:1": bad } }), NO_OMISSIONS), /asv: 2:1:1 (contains corrupted characters|has surrounding whitespace)/, bad);
  }
  for (const html of ["a &amp; b", "x &#39; y", "line<br>break", "<i>italic</i>"]) {
    assert.throws(() => buildBible(sources({ ylt: { "2:1:1": html } }), NO_OMISSIONS), /ylt: 2:1:1 contains HTML markup/, html);
  }
  assert.throws(() => buildBible(sources({ web: { "2:1:1": "&gt; &lt; leftover" } }), NO_OMISSIONS), /web: 2:1:1 contains HTML markup/);
  // In WEB the same artefacts are cleaned, but anything left over is still rejected.
  assert.throws(() => buildBible(sources({ web: { "2:1:1": "unbalanced } brace" } }), NO_OMISSIONS), /web: 2:1:1 contains corrupted characters/);
});

test("rejects BBE or any other unapproved translation", () => {
  const s = sources();
  s.rowsByVersion.bbe = rows("bbe");
  assert.throws(() => buildBible(s, NO_OMISSIONS), /Unexpected translation "bbe"/);
});

test("rejects a missing translation, wrong book list or chapter gap", () => {
  const missing = sources();
  delete missing.rowsByVersion.ylt;
  assert.throws(() => buildBible(missing, NO_OMISSIONS), /Missing source rows for ylt/);

  const books = sources();
  books.keyEnglish = books.keyEnglish.slice(0, 65);
  assert.throws(() => buildBible(books, NO_OMISSIONS), /Expected 66 books/);

  const order = sources();
  [order.keyEnglish[1], order.keyEnglish[2]] = [order.keyEnglish[2], order.keyEnglish[1]];
  assert.throws(() => buildBible(order, NO_OMISSIONS), /Book order broken/);

  const gap = sources();
  gap.rowsByVersion.kjv = gap.rowsByVersion.kjv.filter((r) => r.field[0] !== 1_002_002);
  assert.throws(() => buildBible(gap, NO_OMISSIONS), /missing from the reference versification/);
});

// ---- renderBibleFiles -------------------------------------------------------

test("renders 264 book files, tables and static lazy loaders deterministically", () => {
  const first = renderBibleFiles(buildBible(sources(), NO_OMISSIONS));
  const second = renderBibleFiles(buildBible(sources(), NO_OMISSIONS));
  assert.deepEqual([...first.entries()], [...second.entries()]);
  const bookFiles = [...first.keys()].filter((p) => /^(kjv|asv|web|ylt)\//.test(p));
  assert.equal(bookFiles.length, 264);
  assert.ok(first.has("metadata.json") && first.has("verse-counts.json") && first.has("loaders.ts"));
  const loaders = first.get("loaders.ts");
  assert.equal((loaders.match(/\(\) => require\("\.\/(kjv|asv|web|ylt)\/[a-z0-9-]+\.json"\)/g) ?? []).length, 264);
  assert.doesNotMatch(loaders, /^import .*\.json/m, "no eager JSON imports");
  assert.doesNotMatch([...first.keys()].join("\n"), /bbe/);
  const metadata = JSON.parse(first.get("metadata.json"));
  assert.equal(metadata.defaultVersion, "kjv");
  assert.doesNotMatch(first.get("metadata.json"), /kjv 1:1:1/, "metadata holds no verse text");
});

// ---- Vendored source integrity ---------------------------------------------

test("refuses vendored sources whose hash no longer matches", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bible-sources-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.cpSync(path.resolve("assets/bible-sources"), dir, { recursive: true });
  const manifestPath = path.join(dir, "sources.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  manifest.files["t_web.js"].sha256 = "0".repeat(64);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  assert.throws(() => readVendoredSources(dir), /t_web\.js does not match its pinned SHA-256/);
});
