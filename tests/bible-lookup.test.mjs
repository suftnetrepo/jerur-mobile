/**
 * Bible text access as the app uses it (bible-lookup.ts + generated loaders):
 * opening a chapter loads exactly one book of the selected translation,
 * metadata-only helpers load none, and missing verses resolve explicitly.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { BIBLE_BOOK_LOADERS } from "../src/bible/data/loaders";
import {
  getChapter,
  getChapters,
  getNextChapterRef,
  getPreviousChapterRef,
  getVerse,
  getVerseCount,
  getVerseRange,
  getVerses,
  resolveVerse,
} from "../src/bible/bible-lookup";
import { getBibleVersion, getBibleVersions, getBook, getBooks, isBibleVersionId, isVerseOmitted } from "../src/bible/bible-books";

// Record every book load (loaders are wrapped before any text is touched).
const loads = [];
for (const [version, books] of Object.entries(BIBLE_BOOK_LOADERS)) {
  for (const [book, load] of Object.entries(books)) {
    books[book] = () => {
      loads.push(`${version}/${book}`);
      return load();
    };
  }
}
const loadsDuring = (fn) => {
  const start = loads.length;
  const result = fn();
  return { result, loaded: [...new Set(loads.slice(start))] };
};

test("metadata, verse counts and navigation load no Bible text", () => {
  const { loaded } = loadsDuring(() => {
    assert.equal(getBooks().length, 66);
    assert.equal(getBook(19)?.name, "Psalms");
    assert.deepEqual(getBibleVersions().map((v) => v.abbreviation), ["KJV", "ASV", "WEB", "YLT"]);
    assert.equal(getChapters(1).length, 50);
    assert.equal(getVerseCount("kjv", 19, 119), 176);
    assert.equal(getVerseCount("web", 45, 16), 24);
    assert.equal(getVerseCount("kjv", 45, 16), 27);
    assert.equal(getVerseCount("kjv", 64, 1), 14);
    assert.deepEqual(getNextChapterRef(1, 50), { book: 2, chapter: 1 });
    assert.deepEqual(getPreviousChapterRef(2, 1), { book: 1, chapter: 50 });
    assert.equal(getPreviousChapterRef(1, 1), null);
    assert.equal(getNextChapterRef(66, 22), null);
    assert.ok(isVerseOmitted("web", 44, 8, 37));
    assert.ok(!isVerseOmitted("kjv", 44, 8, 37));
  });
  assert.deepEqual(loaded, []);
});

test("opening a chapter loads only that book of the selected translation", () => {
  const { result, loaded } = loadsDuring(() => getChapter("web", 43, 3));
  assert.deepEqual(loaded, ["web/43"]);
  assert.equal(result.verses.find((v) => v.verse === 16)?.text.startsWith("For God so loved the world"), true);

  const other = loadsDuring(() => getChapter("kjv", 43, 3));
  assert.deepEqual(other.loaded, ["kjv/43"]);
  assert.notEqual(result.verses[15].text, other.result.verses[15].text);
});

test("chapter results are cached and referentially stable", () => {
  const first = getChapter("asv", 19, 119);
  const { result, loaded } = loadsDuring(() => getChapter("asv", 19, 119));
  assert.equal(result, first);
  assert.deepEqual(loaded, []);
  assert.equal(result.slots.length, 176);
  assert.equal(result.verses.length, 176);
});

test("verse ids, ranges and single verses", () => {
  const verse = getVerse("ylt", 1, 1, 1);
  assert.equal(verse?.id, 1_001_001);
  assert.equal(verse?.book, 1);
  assert.deepEqual(getVerseRange("kjv", 43, 3, 18, 16).map((v) => v.verse), [16, 17, 18]);
  assert.equal(getVerses("kjv", 43, 3).length, 36);
});

test("omitted verses keep their slot and are never filled", () => {
  const acts8 = getChapter("web", 44, 8);
  assert.equal(acts8.slots.length, 40);
  assert.equal(acts8.slots[36].text, null);
  assert.equal(acts8.verses.length, 39);
  assert.equal(getVerse("web", 44, 8, 37), undefined);
  assert.ok(getVerse("kjv", 44, 8, 37));
});

test("resolveVerse maps a missing verse to the nearest one, flagged as inexact", () => {
  assert.deepEqual(resolveVerse("kjv", 43, 3, 16), { verse: 16, exact: true });
  assert.deepEqual(resolveVerse("web", 44, 8, 37), { verse: 36, exact: false });
  assert.deepEqual(resolveVerse("web", 45, 16, 27), { verse: 24, exact: false });
  assert.deepEqual(resolveVerse("kjv", 64, 1, 15), { verse: 14, exact: false });
  assert.deepEqual(resolveVerse("kjv", 43, 3, 0), { verse: 1, exact: false });
  assert.equal(resolveVerse("kjv", 43, 99, 1), undefined);
});

test("invalid input returns empty results and never throws or loads", () => {
  const { loaded } = loadsDuring(() => {
    for (const [version, book, chapter] of [["bbe", 1, 1], ["kjv", 0, 1], ["kjv", 67, 1], ["kjv", 1, 51], ["kjv", 1, 1.5], ["kjv", NaN, 1]]) {
      assert.deepEqual(getChapter(version, book, chapter).slots, [], `${version} ${book} ${chapter}`);
      assert.equal(getVerseCount(version, book, chapter), 0);
    }
  });
  assert.deepEqual(loaded, []);
  assert.equal(isBibleVersionId("bbe"), false);
  assert.equal(isBibleVersionId("web"), true);
  assert.equal(getBibleVersion("bbe").id, "kjv");
  assert.equal(getBibleVersion(null).id, "kjv");
});
