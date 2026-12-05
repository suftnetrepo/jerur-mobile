import { test } from "node:test";
import assert from "node:assert/strict";
import { formatHymnShareText } from "../src/hymns/share-text";
import { formatCreditLines, formatNotationParts, getHymnAttribution } from "../src/hymns/attribution";
/** @typedef {import("../src/hymns/types").Hymn} Hymn */

/** @type {Hymn} */
const base = {
  id: "008.15",
  title: "Glory To His Name",
  notation: { raw: "Ab - 4/4 on 1 - MI", key: "Ab", timeSignature: "4/4", startingBeat: "1", startingNote: "MI" },
  blocks: [
    { type: "stanza", label: "Verse 1", kind: "verse", text: "Down at the cross where my Savior died,\nDown where for cleansing  from sin I cried;" },
    { type: "stanza", label: "Chorus", kind: "chorus", text: "Glory to His name, glory to His name;" },
    { type: "note", label: "Round" },
  ],
  scriptures: [{ reference: "Colossians 1:20", url: "https://example.test/col-1-20" }],
  topics: ["Cross"],
  credits: [
    { name: "Hoffman, Elisha A.", role: "Lyricist" },
    { name: "Stockton, John H.", role: "Composer" },
    { name: "Stevens, R. J.", role: "Arranger" },
    { name: "Public Domain", role: "Copyright Holder" },
  ],
  copyright: { statement: ["Public Domain", "(This hymn is free to use)"], classification: "public-domain" },
  disclaimers: ["None"],
};

test("share text carries number, title, labelled stanzas, verbatim lyrics and attribution", () => {
  assert.equal(
    formatHymnShareText(base),
    [
      "Hymn 008.15 · Glory To His Name",
      "Verse 1\nDown at the cross where my Savior died,\nDown where for cleansing  from sin I cried;",
      "Chorus\nGlory to His name, glory to His name;",
      "[Round]",
      [
        "Words: Hoffman, Elisha A.",
        "Music: Stockton, John H.",
        "Arranged by: Stevens, R. J.",
        "Public Domain",
        "(This hymn is free to use)",
      ].join("\n"),
    ].join("\n\n"),
  );
});

test("share text keeps copyright statements and disclaimers verbatim, dropping only source placeholders", () => {
  /** @type {Hymn} */
  const restricted = {
    ...base,
    id: "20211",
    credits: [{ name: "Lister, Mosie", role: "Lyricist" }],
    copyright: { statement: ["© Copyright 1988 Mosie Lister Songs. All Rights Reserved. Used by Permission.", "null"], classification: "restricted" },
    disclaimers: ["This hymn is free to use but with the following exception(s):", "1. The hymn writer does not want this hymn and its arrangement altered in any way."],
  };
  const text = formatHymnShareText(restricted);
  assert.ok(text.endsWith(
    [
      "Words: Lister, Mosie",
      "© Copyright 1988 Mosie Lister Songs. All Rights Reserved. Used by Permission.",
      "This hymn is free to use but with the following exception(s):",
      "1. The hymn writer does not want this hymn and its arrangement altered in any way.",
    ].join("\n"),
  ));
  assert.ok(!/\bnull\b/.test(text));
});

test("share text with no credits or copyright omits the attribution block", () => {
  /** @type {Hymn} */
  const bare = { ...base, credits: [], copyright: { statement: [], classification: "restricted" }, disclaimers: [], blocks: [base.blocks[0]] };
  assert.equal(formatHymnShareText(bare), `Hymn 008.15 · Glory To His Name\n\n${base.blocks[0].label}\n${base.blocks[0].text}`);
});

test("attribution groups credits and filters placeholders", () => {
  const attribution = getHymnAttribution({ ...base, disclaimers: ["None"], copyright: { statement: ["Public Domain", "null"], classification: "restricted" } });
  assert.deepEqual(attribution.words, ["Hoffman, Elisha A."]);
  assert.deepEqual(attribution.music, ["Stockton, John H."]);
  assert.deepEqual(attribution.arrangers, ["Stevens, R. J."]);
  assert.deepEqual(attribution.copyright, ["Public Domain"]);
  assert.deepEqual(attribution.disclaimers, []);
  assert.deepEqual(attribution.scriptures, ["Colossians 1:20"]);
  assert.deepEqual(formatCreditLines({ ...attribution, words: ["A", "B"], music: [], arrangers: [] }), ["Words: A; B"]);
});

test("notation shows only valid components", () => {
  assert.deepEqual(formatNotationParts(base.notation), ["Key of Ab", "4/4", "Begins on beat 1", "Starting note MI"]);
  assert.deepEqual(
    formatNotationParts({ raw: "F - 6/4 on null - SOL", key: "F", timeSignature: "6/4", startingBeat: null, startingNote: "SOL" }),
    ["Key of F", "6/4", "Starting note SOL"],
  );
  assert.deepEqual(formatNotationParts({ raw: "null - null on null - null", key: null, timeSignature: null, startingBeat: null, startingNote: null }), []);
});
