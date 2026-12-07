/**
 * Every devotional and inspiration passage must be the passage its reference
 * names, word for word against the app's own KJV.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { inspirationData } from "../src/inspiration/data";
import { devotionalData } from "../src/devotional/data";
import { getVerseById } from "../src/devotional/logic";
import { getBooks } from "../src/bible/bible-books";
import { getVerseRange } from "../src/bible/bible-lookup";
import { SOURCE_CORRECTIONS } from "../scripts/lib/bible-source.mjs";
import { parseSources, readVendoredSources } from "../scripts/generate-bible-data.mjs";
import { fileURLToPath } from "node:url";

const verses = Object.values(inspirationData.verses);

// The only differences allowed, each exactly as written: [devotional wording,
// app KJV wording]. "our's" is an old spelling; "NUN." is a Psalm 119 stanza
// heading the reader omits.
const ACCEPTED = {
  "Titus 3:14": [" ours ", " our's "],
  "Psalm 119:105": ["NUN. ", ""],
};

// Punctuation and capitals vary between KJV editions, so words are compared.
// Square-bracketed Psalm titles are not part of the app's verse text.
const words = (text) => (text.replace(/\[[^\]]*\]/g, " ").toLowerCase().match(/[a-z']+/g) ?? []).join(" ");

const bookFor = (name) => getBooks().find((book) => book.name === name || book.name === `${name}s`);

test("each reference agrees with its id and its book, chapter and verse fields", () => {
  for (const verse of verses) {
    const range = verse.endVerse > verse.startVerse ? `${verse.startVerse}-${verse.endVerse}` : `${verse.startVerse}`;
    assert.equal(verse.reference, `${verse.book} ${verse.chapter}:${range}`);
    assert.equal(verse.id, verse.reference.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
    assert.ok(bookFor(verse.book), verse.reference);
  }
});

test("each passage is the text its reference names", () => {
  const wrong = [];
  for (const verse of verses) {
    const own = getVerseRange("kjv", bookFor(verse.book).number, verse.chapter, verse.startVerse, verse.endVerse);
    assert.equal(own.length, verse.endVerse - verse.startVerse + 1, verse.reference);
    const [from, to] = ACCEPTED[verse.reference] ?? ["", ""];
    const shown = from ? verse.text.replace(from, to) : verse.text;
    if (words(shown) !== words(own.map((v) => v.text).join(" "))) wrong.push(verse.reference);
  }
  assert.deepEqual(wrong, []);
});

test("every devotional day resolves to a verse", () => {
  const entries = devotionalData.allDevotionals;
  assert.equal(entries.length, 365);
  for (const entry of entries) assert.ok(getVerseById(entry.verseId), `${entry.id}: ${entry.verseId}`);
});

test("the corrected Matthew devotionals show the right passages", () => {
  const verseOn = (month, day) => getVerseById(devotionalData.collectionsByMonth[month].devotionals.find((d) => d.monthDay === day).verseId);
  for (const [month, day] of [[2, 11], [6, 30], [12, 22]]) {
    assert.equal(verseOn(month, day).reference, "Matthew 22:37-39");
    assert.match(verseOn(month, day).text, /^Jesus said unto him, Thou shalt love the Lord .* love thy neighbour as thyself\.$/);
  }
  assert.equal(verseOn(10, 26).reference, "Matthew 26:41");
  assert.match(verseOn(10, 26).text, /^Watch and pray, .* the flesh is weak\.$/);
});

test("the verified Galatians 2:20 correction is in the app's KJV", () => {
  assert.match(getVerseRange("kjv", 48, 2, 20, 20)[0].text, /^I am crucified with Christ: nevertheless I live;/);
  const raw = parseSources(readVendoredSources(fileURLToPath(new URL("../assets/bible-sources", import.meta.url))));
  for (const [version, entries] of Object.entries(SOURCE_CORRECTIONS)) {
    for (const [ref, [wrong]] of Object.entries(entries)) {
      const row = raw.rowsByVersion[version].find(({ field }) => field.slice(1, 4).join(":") === ref);
      assert.ok(row.field[4].includes(wrong), `${version} ${ref}: the source no longer needs this correction`);
    }
  }
});
