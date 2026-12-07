/** Home sermon list, share text and transcript handling. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatSermonShareText, readTranscript, toLatestSermons, transcriptParagraphs } from "../src/sermons/sermons";

const sermon = (id, preachedAt, extra = {}) => ({ id, title: `Title ${id}`, speakerName: "Speaker", preachedAt, youtubeUrl: "https://youtu.be/dQw4w9WgXcQ", ...extra });
const ids = (list) => list.map((s) => s.id);

test("five newest sermons, newest first", () => {
  const list = ["01", "06", "03", "02", "05", "04"].map((d) => sermon(d, `2026-11-${d}T10:00:00Z`));
  assert.deepEqual(ids(toLatestSermons(list)), ["06", "05", "04", "03", "02"]);
});

test("sermons without a playable YouTube link are left out", () => {
  const list = [sermon("a", "2026-11-02", { youtubeUrl: "" }), sermon("b", "2026-11-01"), sermon("c", null)];
  assert.deepEqual(ids(toLatestSermons(list)), ["b", "c"]);
});

test("a backend without list support (single object or null) still works", () => {
  assert.deepEqual(ids(toLatestSermons(sermon("only", "2026-11-01"))), ["only"]);
  assert.deepEqual(toLatestSermons(null), []);
  assert.deepEqual(toLatestSermons(undefined), []);
});

test("share text carries the chosen sermon's title, speaker, church and link", () => {
  assert.equal(
    formatSermonShareText(sermon("x", null, { title: "Far Above", speakerName: "Pastor A" }), "Winners Chapel"),
    "Far Above\nPastor A\nWinners Chapel\nhttps://youtu.be/dQw4w9WgXcQ",
  );
  assert.equal(formatSermonShareText(sermon("x", null, { speakerName: " " }), undefined), "Title x\nhttps://youtu.be/dQw4w9WgXcQ");
});

test("a transcript is only accepted for the sermon that was asked for", () => {
  assert.equal(readTranscript("1", { id: "1", transcript: "  Words  " }), "Words");
  assert.equal(readTranscript("1", { id: "1", transcript: null }), null);
  assert.equal(readTranscript("1", { id: "1", transcript: "   " }), null);
  assert.equal(readTranscript("1", { id: "2", transcript: "Other" }), null);
  assert.equal(readTranscript("1", { id: "1", title: "Latest sermon from an older backend" }), null);
  assert.equal(readTranscript("1", null), null);
});

test("paragraphs split on blank lines and keep line breaks inside them", () => {
  assert.deepEqual(transcriptParagraphs("One\r\ntwo\r\n\r\n  Three\n\n\n\n"), ["One\ntwo", "Three"]);
});
