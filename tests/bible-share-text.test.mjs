/** Share and note text carry the translation the passage was read in. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatNoteAppendText, formatShareText, formatVerseReference } from "../src/bible/share-text";
import { getBook, getVerse, getVerseRange } from "../src/bible/bible-lookup";

const john = getBook(43);

test("single-verse share is labelled with the selected translation", () => {
  const web = getVerse("web", 43, 3, 16);
  const text = formatShareText(john, 3, [web], "WEB");
  assert.match(text, /\n\nJohn 3:16 \(WEB\)$/);
  assert.ok(text.startsWith(`"${web.text}"`));
  assert.doesNotMatch(text, /KJV/);
});

test("ranges and whole chapters are labelled too", () => {
  const verses = getVerseRange("ylt", 43, 3, 16, 17);
  assert.match(formatShareText(john, 3, verses, "YLT"), /^16 .+\n17 .+\n\nJohn 3:16-17 \(YLT\)$/);
  assert.match(formatShareText(john, 3, verses, "ASV", { wholeChapter: true }), /\n\nJohn 3 \(ASV\)$/);
  assert.equal(formatVerseReference(john, 3, verses), "John 3:16-17");
});

test("note text records the translation it was taken from", () => {
  const kjv = getVerse("kjv", 43, 3, 16);
  assert.equal(formatNoteAppendText(john, 3, [kjv], "KJV"), `John 3:16 (KJV)\n\n${kjv.text}`);
  const range = getVerseRange("web", 43, 3, 16, 17);
  assert.equal(formatNoteAppendText(john, 3, range, "WEB"), `John 3:16-17 (WEB)\n\n16. ${range[0].text}\n17. ${range[1].text}`);
});
