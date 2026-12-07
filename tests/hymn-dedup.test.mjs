/** Deduplication rules, on small made-up hymns (no hymn source needed). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { deduplicateHymns, lyricFingerprint } from "../scripts/lib/hymn-dedup.mjs";

const hymn = (id, title, stanzas, extra = {}) => ({
  id,
  title,
  sourceTitle: title,
  notation: { raw: "C - 4/4 on 1 - DO", key: "C", timeSignature: "4/4", startingBeat: "1", startingNote: "DO" },
  blocks: stanzas.map((text, i) => ({ type: "stanza", label: `Verse ${i + 1}`, kind: "verse", text })),
  scriptures: [],
  topics: [],
  credits: [],
  copyright: { statement: ["Public Domain"], classification: "public-domain" },
  disclaimers: ["None"],
  ...extra,
});
const visibleIds = (hymns) => deduplicateHymns(hymns).visible.map((h) => h.id);

test("identical lyrics merge whatever the number, title, punctuation, order or closing Amen", () => {
  const result = deduplicateHymns([
    hymn("100", "Morning Song", ["Wake, my soul!", "Sing the day"]),
    hymn("900", "Psalm One", ["Sing the day.", "WAKE my soul", "Amen."]),
  ]);
  assert.equal(result.visible.length, 1);
  assert.deepEqual(result.visible[0].aliases, ["900"]);
  assert.deepEqual(result.visible[0].altTitles, ["Psalm One"]);
  assert.equal(result.visible[0].versions[0].id, "900");
  assert.equal(result.report.duplicatesHidden, 1);
});

test("an extended version of the same number and title merges, keeping every verse under the base number", () => {
  const [merged] = deduplicateHymns([
    hymn("039", "Fathers", ["one", "two"]),
    hymn("039.15", "Fathers", ["one", "middle", "two"]),
  ]).visible;
  assert.equal(merged.id, "039");
  assert.deepEqual(merged.aliases, ["039.15"]);
  assert.deepEqual(merged.blocks.map((b) => b.text), ["one", "middle", "two"]);
  assert.deepEqual(merged.versions.map((v) => v.id), ["039"]);
});

test("genuinely different hymns stay listed", () => {
  // Same title, different words.
  assert.deepEqual(visibleIds([hymn("1", "Grace", ["a b c"]), hymn("2", "Grace", ["d e f"])]), ["1", "2"]);
  // Same numbered family, but neither contains the other.
  assert.deepEqual(visibleIds([hymn("039", "T", ["a", "b"]), hymn("039.15", "T", ["a", "c"])]), ["039", "039.15"]);
  // A shorter song inside a longer one under an unrelated number.
  assert.deepEqual(visibleIds([hymn("100", "Holy", ["holy"]), hymn("900", "Holy", ["holy", "more"])]), ["100", "900"]);
  // Same number family but a different title.
  assert.deepEqual(visibleIds([hymn("039", "One", ["a"]), hymn("039.15", "Two", ["a", "b"])]), ["039", "039.15"]);
});

test("the plain number is preferred, else the first in natural order", () => {
  assert.deepEqual(visibleIds([hymn("005.15", "T", ["same"]), hymn("200", "T", ["same"])]), ["200"]);
  assert.deepEqual(visibleIds([hymn("20563B", "T", ["same"]), hymn("20563A", "T", ["same"])]), ["20563A"]);
});

test("Amen-only and non-Latin lyrics are not all treated as the same hymn", () => {
  assert.equal(lyricFingerprint(hymn("1", "T", ["Amen, amen."])).words, "amen amen");
  assert.deepEqual(visibleIds([hymn("1", "A", ["Amen"]), hymn("2", "B", ["Amen amen amen"])]), ["1", "2"]);
  assert.deepEqual(visibleIds([hymn("1", "A", ["святой"]), hymn("2", "B", ["хвала"])]), ["1", "2"]);
});

test("hymns without duplicates are passed through unchanged", () => {
  const single = hymn("7", "Alone", ["only"]);
  assert.equal(deduplicateHymns([single]).visible[0], single);
});
