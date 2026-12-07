/**
 * Scripture display formatting: supplied words are unwrapped, margin notes
 * removed, and no word of Scripture is lost — checked against the real
 * devotional data, the app's own KJV and the vendored source of all four
 * translations.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { formatScripture } from "../src/bible/format-scripture";
import { inspirationData } from "../src/inspiration/data";
import { getBooks } from "../src/bible/bible-books";
import { getVerse, getVerseRange } from "../src/bible/bible-lookup";
import { formatNoteAppendText, formatShareText } from "../src/bible/share-text";
import { VERSIONS, cleanVerseText, parseExportedArray } from "../scripts/lib/bible-source.mjs";
import { parseSources, readVendoredSources } from "../scripts/generate-bible-data.mjs";
import { fileURLToPath } from "node:url";

const raw = JSON.parse(fs.readFileSync(new URL("../assets/data/bible-inspiration.json", import.meta.url)));
const kjv = (text) => formatScripture(text, "KJV");

test("translator-supplied words keep the word and lose the braces", () => {
  assert.equal(kjv("trusteth in {him}."), "trusteth in him.");
  assert.equal(kjv("{whose} mind {is} stayed {on thee}:"), "whose mind is stayed on thee:");
  assert.equal(kjv("[{A Psalm} of David.]"), "[A Psalm of David.]");
  assert.equal(kjv("The LORD {is} my light"), "The LORD is my light");
});

test("margin notes are removed, with the spacing tidied", () => {
  for (const note of [
    "{perfect...: Heb. peace, peace}",
    "{mind: or, thought, or, imagination}",
    "{everlasting...: Heb. the rock of ages}",
    "{is born: Gr. has been born}",
    "{a bushel: the word in the original signifieth a measure}",
  ]) {
    assert.equal(kjv(`One. ${note}`), "One.", note);
    assert.equal(kjv(`${note} One.`), "One.", note);
    assert.equal(kjv(`One. ${note} Two.`), "One. Two.", note);
    assert.equal(kjv(`One ${note}, two`), "One, two", note);
    assert.equal(kjv(`One${note}two`), "One two", note);
  }
});

test("several annotations in one passage", () => {
  assert.equal(
    kjv("Thou wilt keep {him} in perfect peace, {whose} mind {is} stayed {on thee}: because he trusteth in thee. {perfect...: Heb. peace, peace} {mind: or, thought, or, imagination}"),
    "Thou wilt keep him in perfect peace, whose mind is stayed on thee: because he trusteth in thee.",
  );
});

test("nothing is removed on a guess, and plain Scripture is returned as it is", () => {
  assert.equal(kjv("a {strange: unknown kind} note"), "a {strange: unknown kind} note");
  const plain = "a better vineyard than it: or, if it seem good to thee,  I will give";
  for (const version of ["KJV", "ASV", "WEB", "YLT"]) assert.equal(formatScripture(plain, version), plain);
  for (const version of ["ASV", "YLT", "unknown"]) assert.equal(formatScripture("a {word} here", version), "a {word} here");
});

test("every devotional and inspiration verse is clean", () => {
  const verses = Object.values(inspirationData.verses);
  assert.equal(verses.length, Object.keys(raw.verses).length);
  for (const verse of verses) {
    assert.doesNotMatch(verse.text, /[{}]|\.\.\.:|\b(Heb|Gr|Chald)\./, verse.reference);
    assert.doesNotMatch(verse.text, / {2}|\s[,.;:?!]|^\s|\s$/, verse.reference);
  }
  assert.match(inspirationData.verses["isaiah-26-3"].text, /^Thou wilt keep him in perfect peace, whose mind is stayed on thee/);
});

test("no Scripture word is added or removed", () => {
  const words = (text) => text.match(/[A-Za-z']+/g) ?? [];
  for (const [id, source] of Object.entries(raw.verses)) {
    // Independent of the formatter: drop spans containing a colon, then braces.
    const expected = source.text.replace(/\{[^{}]*:[^{}]*\}/g, " ").replace(/[{}]/g, "");
    assert.deepEqual(words(inspirationData.verses[id].text), words(expected), source.reference);
  }
});

test("cleaned verses match the app's own KJV word for word", () => {
  // Source-data differences, none caused by formatting: three spellings,
  // one "NUN." stanza heading, and two entries whose text is a neighbouring
  // passage (Matthew 22:37-39 and 26:41).
  const known = ["Galatians 2:20", "Titus 3:14", "Psalm 32:5", "Psalm 119:105", "Matthew 22:37-39", "Matthew 26:41"];
  const words = (text) => (text.replace(/\[[^\]]*\]/g, " ").toLowerCase().match(/[a-z']+/g) ?? []).join(" ");
  const differing = Object.values(inspirationData.verses).filter((verse) => {
    const book = getBooks().find((b) => b.name === verse.book || b.name === `${verse.book}s`);
    const own = getVerseRange("kjv", book.number, verse.chapter, verse.startVerse, verse.endVerse);
    return words(verse.text) !== words(own.map((v) => v.text).join(" "));
  });
  assert.deepEqual(differing.map((v) => v.reference).filter((r) => !known.includes(r)), []);
});

test("all four translations: reader, share and note text carry no annotations", () => {
  const john = getBooks()[42];
  for (const { id } of VERSIONS) {
    const verse = getVerse(id, 43, 3, 16);
    const label = id.toUpperCase();
    assert.equal(formatScripture(verse.text, label), verse.text);
    assert.doesNotMatch(formatShareText(john, 3, [verse], label) + formatNoteAppendText(john, 3, [verse], label), /[{}]/);
  }
});

test("all four translations: the formatter agrees with the vendored sources", () => {
  const { rowsByVersion } = parseSources(readVendoredSources(fileURLToPath(new URL("../assets/bible-sources", import.meta.url))));
  for (const { id } of VERSIONS) {
    for (const { field } of rowsByVersion[id]) {
      const text = field[4];
      if (id !== "web") {
        assert.equal(formatScripture(text, id), text);
        continue;
      }
      if (!text.includes("{")) continue;
      // The build also repairs quotes and a Psalm title marker; do the same
      // first so only the footnote rule is being compared.
      const repaired = text.replace(/\\"/g, '"');
      assert.equal(formatScripture(repaired, "WEB").replace(/^&gt;\s*/, ""), cleanVerseText("web", text).text, field.slice(1, 4).join(":"));
    }
  }
});
