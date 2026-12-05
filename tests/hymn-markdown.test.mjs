import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { KNOWN_INVALID_HYMNS, buildLibrary, classifyCopyright, parseHymnMarkdown, renderLibraryFiles } from "../scripts/lib/hymn-markdown.mjs";
import { file, hymnMarkdown } from "./support/hymn-fixtures.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GENERATOR = path.join(REPO, "scripts/generate-hymns-data.mjs");
const NODE_FLAGS = ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON"];

test("converts a Markdown hymn into the structured shape", () => {
  const hymn = parseHymnMarkdown("001", hymnMarkdown());
  assert.deepEqual(hymn, {
    id: "001",
    title: "Holy, Holy, Holy",
    sourceTitle: "Holy, Holy, Holy",
    notation: { raw: "Eb - 4/4 on 1 - DO", key: "Eb", timeSignature: "4/4", startingBeat: "1", startingNote: "DO" },
    blocks: [
      { type: "stanza", label: "Verse 1", kind: "verse", text: "Holy, holy, holy, Lord God Almighty!" },
      { type: "stanza", label: "Chorus", kind: "chorus", text: "Glory to His name." },
    ],
    scriptures: [{ reference: "Isaiah 6:3", url: "https://www.biblegateway.com/passage/?search=Isaiah%206%3A3" }],
    topics: ["Praise/Adoration", "Worship"],
    credits: [
      { name: "Dykes, John Bacchus", role: "Composer" },
      { name: "Heber, Reginald", role: "Lyricist" },
      { name: "Public Domain", role: "Copyright Holder" },
    ],
    copyright: { statement: ["Public Domain", "(This hymn is free to use)"], classification: "public-domain" },
    disclaimers: ["None"],
  });
});

test("preserves lyric text verbatim: punctuation, internal spacing, line breaks and stray symbols", () => {
  const text = "O to be like Thee!  Lowly in spirit,\nholy and harmless, *gloam — patient & brave;\n  meet him in the air>";
  const hymn = parseHymnMarkdown("097", hymnMarkdown({ id: "097", stanzas: [["Verse 1", `\n ${text}  \n\n`]] }));
  assert.equal(hymn.blocks[0].text, text, "only the blank space around the stanza is trimmed");
});

test("keeps source stanza order even when verse numbers are out of sequence", () => {
  const stanzas = [["Verse 3", "c"], ["Verse 1", "a"], ["Verse 2", "b"], ["Chorus", "x"], ["Verse 4", "d"]];
  const hymn = parseHymnMarkdown("097", hymnMarkdown({ id: "097", stanzas }));
  assert.deepEqual(hymn.blocks.map((b) => b.label), ["Verse 3", "Verse 1", "Verse 2", "Chorus", "Verse 4"]);
});

test("classifies stanza kinds and treats an empty Round heading as a performance note", () => {
  const stanzas = [["Verse 1", "a"], ["Refrain", "r"], ["Last Chorus", "lc"], ["Coda", "c"], ["Amen", "Amen."], ["Round", ""]];
  const hymn = parseHymnMarkdown("531A", hymnMarkdown({ id: "531A", stanzas }));
  assert.deepEqual(
    hymn.blocks.map((b) => [b.type, b.label, b.kind]),
    [["stanza", "Verse 1", "verse"], ["stanza", "Refrain", "chorus"], ["stanza", "Last Chorus", "chorus"], ["stanza", "Coda", "other"], ["stanza", "Amen", "other"], ["note", "Round", undefined]],
  );
});

test("keeps only valid notation components", () => {
  const partial = parseHymnMarkdown("21576", hymnMarkdown({ id: "21576", notation: "F - 6/4 on null - SOL" }));
  assert.deepEqual(partial.notation, { raw: "F - 6/4 on null - SOL", key: "F", timeSignature: "6/4", startingBeat: null, startingNote: "SOL" });
  const complexBeat = parseHymnMarkdown("002", hymnMarkdown({ id: "002", notation: "Ab - 6/8 on 4+ - MI" }));
  assert.equal(complexBeat.notation.startingBeat, "4+");
});

test("rejects empty verses (other than performance notes) and hymns with no verses", () => {
  assert.throws(() => parseHymnMarkdown("010", hymnMarkdown({ id: "010", stanzas: [["Verse 1", "a"], ["Verse 2", "   "]] })), /010: empty verse "Verse 2"/);
  assert.throws(() => parseHymnMarkdown("011", hymnMarkdown({ id: "011", stanzas: [["Round", ""]] })), /011: no verses/);
  assert.throws(() => parseHymnMarkdown("012", hymnMarkdown({ id: "012", stanzas: [] })), /012: no verses/);
});

test("rejects malformed records", () => {
  const cases = [
    [hymnMarkdown({ title: "" }), /missing title/],
    [hymnMarkdown({ title: "N/A" }), /missing title/],
    [hymnMarkdown({ id: "002" }), /heading id "002" does not match/],
    ["no heading here\n", /first line is not/],
    [hymnMarkdown({ notation: "Eb in 4/4" }), /Notation not in/],
    [hymnMarkdown({ stanzas: [["Bridge", "x"]] }), /unsupported lyric heading "Bridge"/],
    [hymnMarkdown({ scriptures: ["Isaiah 6:3"] }), /malformed Scriptures line/],
    [hymnMarkdown({ stakeholders: ["- Someone (Producer)"] }), /malformed Stakeholders line/],
    [hymnMarkdown().replace("## Topics", "## Tags"), /sections must be exactly/],
    [hymnMarkdown().replace("## Disclaimers\n\nNone\n", ""), /sections must be exactly/],
    [hymnMarkdown().replace("### Verse 1", "#### Verse 1"), /unexpected heading inside Lyrics/],
    [hymnMarkdown().replace("## Lyrics\n\n", "## Lyrics\n\nstray text\n"), /lyric text before the first stanza heading/],
    [hymnMarkdown().replace(/\n/g, "\r\n"), /carriage returns/],
  ];
  for (const [source, pattern] of cases) assert.throws(() => parseHymnMarkdown("001", source), pattern);
});

test("buildLibrary rejects duplicate and non-canonical ids", () => {
  assert.throws(() => buildLibrary([file("20014A"), { ...file("20014A"), name: "20014a.md" }], { knownInvalid: {} }), /non-canonical id|duplicate hymn id/);
  assert.throws(() => buildLibrary([file("8")], { knownInvalid: {} }), /8: non-canonical id \(expected "008"\)/);
  assert.throws(() => buildLibrary([file("notes")], { knownInvalid: {} }), /filename is not a hymn number/);
});

test("buildLibrary reports every invalid record at once instead of dropping any silently", () => {
  const files = [file("001"), file("002", { stanzas: [] }), file("003", { title: "" })];
  assert.throws(
    () => buildLibrary(files, { knownInvalid: {} }),
    (error) => /2 problem\(s\)/.test(error.message) && /002: no verses/.test(error.message) && /003: missing title/.test(error.message),
  );
});

test("excludes exactly the known-invalid entries and records why", () => {
  const files = [
    file("001"),
    file("99998", { title: "Another Bryan Test", stanzas: [] }),
    file("20228", { title: "N/A", stanzas: [] }),
    { name: "README.txt", text: "not a hymn" },
  ];
  const { hymns, excluded, report } = buildLibrary(files);
  assert.deepEqual(hymns.map((h) => h.id), ["001"]);
  assert.deepEqual(excluded.map((e) => e.id), ["20228", "99998"]);
  assert.equal(excluded[0].reason, KNOWN_INVALID_HYMNS["20228"]);
  assert.match(excluded[0].problem, /missing title/);
  assert.match(excluded[1].problem, /no verses/);
  assert.deepEqual(report.ignoredNonMarkdownFiles, ["README.txt"]);
});

test("a known-invalid entry that becomes valid stops the build for review", () => {
  assert.throws(() => buildLibrary([file("99998")]), /99998: listed as known-invalid but now parses/);
});

test("copyright classification is strict metadata and never excludes hymns", () => {
  const pd = { copyright: ["Public Domain", "(This hymn is free to use)"] };
  const restricted = [
    { copyright: ["© Copyright 2006 by Diana Dow. All Rights Reserved. Used by Permission."], stakeholders: ["- Dow, Diana (Copyright Holder)"] },
    { stakeholders: ["- Word Music, Inc. (Copyright Holder)"] }, // PD statement contradicted by a named holder
    { stakeholders: ["- Heber, Reginald (Lyricist)"] }, // no rights holder recorded
    { copyright: ["Public Domain", "null"] },
    { copyright: ["©Public Domain", "(This hymn is free to use)"] },
    { disclaimers: ["User(s) of this hymn must have a license with CCLI."] },
  ];
  const files = [file("001", pd), ...restricted.map((options, i) => file(String(2 + i).padStart(3, "0"), options))];
  const { hymns, excluded } = buildLibrary(files, { knownInvalid: {} });
  assert.equal(hymns.length, files.length, "restricted hymns are still part of the library");
  assert.equal(excluded.length, 0);
  assert.deepEqual(hymns.map((h) => h.copyright.classification), ["public-domain", ...restricted.map(() => "restricted")]);
  // Copyright lines are preserved verbatim, including source placeholders.
  assert.deepEqual(hymns[4].copyright.statement, ["Public Domain", "null"]);
  assert.equal(classifyCopyright(["Public Domain"], [{ name: "Public Domain", role: "Copyright Holder" }], []), "public-domain");
});

test("output is sorted naturally and rendering is deterministic", () => {
  const ids = ["20014A", "009", "008.15", "1002", "008"];
  const first = buildLibrary(ids.map((id) => file(id)), { knownInvalid: {} });
  const second = buildLibrary([...ids].reverse().map((id) => file(id)), { knownInvalid: {} });
  assert.deepEqual(first.hymns.map((h) => h.id), ["008", "008.15", "009", "1002", "20014A"]);
  const a = renderLibraryFiles(first.hymns);
  const b = renderLibraryFiles(second.hymns);
  assert.deepEqual([...a.entries()], [...b.entries()], "input order must not affect output");
  assert.deepEqual([...a.keys()].sort(), ["index.json", "loaders.ts", ...ids.map((id) => `songs/${id}.json`)].sort());
});

test("index and loaders stay consistent: one lazy loader per index entry, no eager imports", () => {
  const { hymns } = buildLibrary(["001", "008.15", "20014A"].map((id) => file(id)), { knownInvalid: {} });
  const files = renderLibraryFiles(hymns);
  const index = JSON.parse(files.get("index.json"));
  assert.deepEqual(index, hymns.map((h) => ({ id: h.id, title: h.title })), "index carries only id + title");
  const loaders = files.get("loaders.ts");
  for (const { id } of index) {
    assert.ok(loaders.includes(`${JSON.stringify(id)}: () => require("./songs/${id}.json"),`), `lazy loader for ${id}`);
    assert.deepEqual(JSON.parse(files.get(`songs/${id}.json`)), hymns.find((h) => h.id === id));
  }
  assert.ok(!/^import .*songs\//m.test(loaders), "song JSON must never be imported eagerly");
  assert.equal((loaders.match(/\(\) => require\(/g) ?? []).length, index.length);
  assert.equal(renderLibraryFiles([]).get("index.json"), "[]\n");
});

test("the generator CLI is repeatable: two runs produce byte-identical output, and --check detects drift", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hymns-gen-"));
  try {
    const source = path.join(tmp, "src");
    fs.mkdirSync(source);
    for (const f of [file("001"), file("008.15"), file("20014A", { stanzas: [["Verse 1", "a"], ["Round", ""]] })]) fs.writeFileSync(path.join(source, f.name), f.text);
    const run = (out, ...extra) => execFileSync(process.execPath, [...NODE_FLAGS, GENERATOR, "--source", source, "--out", out, "--quiet", ...extra], { encoding: "utf8" });
    const snapshot = (dir) => {
      const files = {};
      const walk = (d, prefix = "") => {
        for (const name of fs.readdirSync(d).sort()) {
          const p = path.join(d, name);
          if (fs.statSync(p).isDirectory()) walk(p, `${prefix}${name}/`);
          else files[`${prefix}${name}`] = fs.readFileSync(p, "utf8");
        }
      };
      walk(dir);
      return files;
    };
    const outA = path.join(tmp, "a");
    const outB = path.join(tmp, "b");
    run(outA);
    run(outB);
    const first = snapshot(outA);
    assert.deepEqual(snapshot(outB), first, "separate runs are byte-identical");
    run(outA);
    assert.deepEqual(snapshot(outA), first, "re-running over existing output changes nothing");
    run(outA, "--check");

    fs.writeFileSync(path.join(outA, "songs", "stale.json"), "{}\n");
    assert.throws(() => run(outA, "--check"), /stale songs\/stale\.json/s);
    run(outA);
    assert.ok(!fs.existsSync(path.join(outA, "songs", "stale.json")), "stale song files are removed");

    // Missing source: allowed only with --allow-missing-source, which then writes an empty library.
    const missing = path.join(tmp, "missing");
    const outC = path.join(tmp, "c");
    assert.throws(() => execFileSync(process.execPath, [...NODE_FLAGS, GENERATOR, "--source", missing, "--out", outC, "--quiet"], { stdio: "pipe" }));
    execFileSync(process.execPath, [...NODE_FLAGS, GENERATOR, "--source", missing, "--out", outC, "--allow-missing-source", "--quiet"], { stdio: "pipe" });
    assert.equal(fs.readFileSync(path.join(outC, "index.json"), "utf8"), "[]\n");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
