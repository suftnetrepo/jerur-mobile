/**
 * Full-library checks against the real hymnal in assets/hymns and the
 * generated data in src/hymns/data. Skipped (with a message) on checkouts
 * that don't have the hymn source — it is intentionally not in Git.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildLibrary } from "../scripts/lib/hymn-markdown.mjs";
import { compareHymnIds } from "../src/hymns/hymn-id.ts";
import { formatHymnTitle } from "../scripts/lib/hymn-title.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.join(REPO, "assets/hymns");
const DATA = path.join(REPO, "src/hymns/data");
const hasSource = fs.existsSync(SOURCE);
const skip = hasSource ? false : "assets/hymns is not present on this checkout (hymn source is kept out of Git)";

const EXPECTED_SOURCE_FILES = 2734;
const EXPECTED_HYMNS = 2732;
/** After merging duplicate records (scripts/lib/hymn-dedup.mjs). */
const EXPECTED_VISIBLE = 2640;
const EXPECTED_EXCLUDED = ["20228", "99998"];

const readSource = () =>
  fs.readdirSync(SOURCE).sort().map((name) => ({ name, text: fs.readFileSync(path.join(SOURCE, name), "utf8") }));

/** Independent, deliberately simple re-extraction of one source section — not the generator's parser. */
function section(text, name) {
  const start = text.indexOf(`\n## ${name}\n`);
  assert.notEqual(start, -1, `section ${name}`);
  const rest = text.slice(start + name.length + 5);
  const end = rest.search(/\n## /);
  return end === -1 ? rest : rest.slice(0, end);
}
const lines = (body) => body.split("\n").map((l) => l.trim()).filter(Boolean);

test("converts all 2,734 source files into exactly 2,732 hymns, excluding only 20228 and 99998", { skip }, () => {
  const files = readSource();
  assert.equal(files.filter((f) => f.name.endsWith(".md")).length, EXPECTED_SOURCE_FILES);
  const { hymns, excluded, report } = buildLibrary(files);
  assert.equal(hymns.length, EXPECTED_HYMNS);
  assert.deepEqual(excluded.map((e) => e.id), EXPECTED_EXCLUDED);
  assert.equal(report.copyrightClassification["public-domain"] + report.copyrightClassification.restricted, EXPECTED_HYMNS);
  assert.equal(report.hymnsWithOutOfSequenceVerseNumbers.length, 44);
  assert.deepEqual(report.hymnsWithPerformanceNotes, ["531A", "20211"]);
});

test("generated data in src/hymns/data is up to date with the source", { skip }, () => {
  execFileSync(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", path.join(REPO, "scripts/generate-hymns-data.mjs"), "--check", "--quiet"], { stdio: "pipe" });
});

test("index, loaders and song files are consistent and naturally sorted", { skip }, () => {
  const index = JSON.parse(fs.readFileSync(path.join(DATA, "index.json"), "utf8"));
  const loaders = fs.readFileSync(path.join(DATA, "loaders.ts"), "utf8");
  const songFiles = fs.readdirSync(path.join(DATA, "songs")).filter((n) => n.endsWith(".json"));
  assert.equal(index.length, EXPECTED_VISIBLE);
  assert.equal(songFiles.length, EXPECTED_VISIBLE);
  const numbers = index.flatMap((h) => [h.id, ...(h.aliases ?? [])]);
  assert.equal(numbers.length, EXPECTED_HYMNS, "every number is either listed or an alias");
  assert.equal(new Set(numbers).size, EXPECTED_HYMNS, "no number appears twice");
  assert.deepEqual([...index].sort((a, b) => compareHymnIds(a.id, b.id)), index, "index is in natural order");
  assert.equal(new Set(index.map((h) => h.id)).size, index.length, "no duplicate ids");
  const loaderIds = [...loaders.matchAll(/^ {2}("[^"]+"): \(\) => require\("\.\/songs\/([^"]+)\.json"\),$/gm)].map((m) => [JSON.parse(m[1]), m[2]]);
  assert.deepEqual(loaderIds.map(([id]) => id), index.map((h) => h.id), "exactly one loader per index entry, same order");
  for (const [id, fileId] of loaderIds) assert.equal(fileId, id, `loader for ${id} points at its own file`);
  for (const entry of index) {
    assert.ok(Object.keys(entry).every((key) => ["id", "title", "aliases", "altTitles"].includes(key)), "index stays lightweight");
    const song = JSON.parse(fs.readFileSync(path.join(DATA, "songs", `${entry.id}.json`), "utf8"));
    assert.equal(song.id, entry.id);
    assert.equal(song.title, entry.title);
    assert.deepEqual(song.aliases, entry.aliases);
  }
  for (const excluded of EXPECTED_EXCLUDED) assert.ok(!songFiles.includes(`${excluded}.json`));
});

test("every hymn preserves its source lyrics, stanza order, notation, credits, copyright and disclaimers", { skip }, () => {
  let checked = 0;
  const markdown = (id) => fs.readFileSync(path.join(SOURCE, `${id}.md`), "utf8");
  const titleOf = (text) => text.split("\n")[0].replace(/^# \S+ - /, "").trim();
  for (const { id: visibleId, aliases = [] } of JSON.parse(fs.readFileSync(path.join(DATA, "index.json"), "utf8"))) {
    const song = JSON.parse(fs.readFileSync(path.join(DATA, "songs", `${visibleId}.json`), "utf8"));
    const members = [visibleId, ...aliases];
    const versions = song.versions ?? [];
    // The one record not listed in `versions` is the one whose lyrics and metadata are shown.
    const shown = members.filter((member) => !versions.some((v) => v.id === member));
    assert.equal(shown.length, 1, `${visibleId} has exactly one source for its lyrics`);
    const [id] = shown;
    const text = markdown(id);

    const sourceTitle = titleOf(markdown(visibleId));
    assert.equal(song.sourceTitle, sourceTitle, `${visibleId} source title`);
    for (const version of versions) {
      const other = markdown(version.id);
      assert.equal(version.title, formatHymnTitle(titleOf(other)), `${version.id} title`);
      assert.equal(version.notation.raw, lines(section(other, "Notation"))[0], `${version.id} notation`);
      assert.deepEqual(version.copyright, lines(section(other, "Copyright")), `${version.id} copyright`);
      assert.deepEqual(version.disclaimers, lines(section(other, "Disclaimers")), `${version.id} disclaimers`);
      assert.equal(version.credits.length, lines(section(other, "Stakeholders")).length, `${version.id} credits`);
    }
    assert.equal(song.title, formatHymnTitle(sourceTitle), `${id} display title`);
    assert.equal(song.title.toLowerCase(), sourceTitle.replace(/\s+/g, " ").toLowerCase(), `${id} title differs only in letter case`);

    const sourceBlocks = section(text, "Lyrics")
      .split(/\n(?=### )/)
      .filter((part) => part.startsWith("### "))
      .map((part) => {
        const [heading, ...body] = part.split("\n");
        return { label: heading.slice(4).trim(), text: body.join("\n").trim() };
      });
    assert.deepEqual(
      song.blocks.map((b) => ({ label: b.label, text: b.type === "stanza" ? b.text : "" })),
      sourceBlocks,
      `${id} lyrics must match the source verbatim and in source order`,
    );
    for (const block of song.blocks) {
      if (block.type === "stanza") assert.notEqual(block.text, "", `${id} ${block.label} is not empty`);
    }

    assert.equal(song.notation.raw, lines(section(text, "Notation"))[0], `${id} notation`);
    assert.deepEqual(song.copyright.statement, lines(section(text, "Copyright")), `${id} copyright`);
    assert.ok(["public-domain", "restricted"].includes(song.copyright.classification));
    assert.deepEqual(song.disclaimers, lines(section(text, "Disclaimers")), `${id} disclaimers`);
    assert.deepEqual(
      song.credits.map((c) => [c.name, c.role]),
      // Names are compared with surrounding whitespace trimmed (the source has e.g. "Hintze, Jakob  (Composer)").
      lines(section(text, "Stakeholders")).map((l) => {
        const m = /^- (.+) \(([^()]+)\)$/.exec(l);
        return m ? [m[1].trim(), m[2]] : [l, null];
      }),
      `${id} credits (authors, composers, arrangers, rights holders)`,
    );
    assert.deepEqual(song.topics.map((t) => `- ${t}`), lines(section(text, "Topics")), `${id} topics`);
    assert.deepEqual(song.scriptures.map((s) => `- [${s.reference}](${s.url})`), lines(section(text, "Scriptures")), `${id} scriptures`);
    checked += members.length;
  }
  assert.equal(checked, EXPECTED_HYMNS);
});
