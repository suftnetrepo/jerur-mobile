/**
 * Pure conversion logic for the Markdown hymnal in assets/hymns -> the app's
 * hymn JSON (see src/hymns/types.ts). No filesystem access here: the CLI in
 * scripts/generate-hymns-data.mjs does the I/O, and the tests drive these
 * functions directly with fixtures.
 *
 * Source format (one file per hymn, named <id>.md):
 *
 *   # <id> - <title>
 *   ## Notation      "<key> - <time> on <beat> - <solfa>"  (components may be "null")
 *   ## Lyrics        "### Verse 1" / "### Chorus" / "### Coda" / ... headings, lyric text beneath
 *   ## Scriptures    "- [Isaiah 6:3](https://...)" lines
 *   ## Topics        "- <topic>" lines
 *   ## Stakeholders  "- <name> (<role>)" lines
 *   ## Copyright     free text lines
 *   ## Disclaimers   free text lines
 *
 * Lyric text is copied verbatim; only the blank space around each stanza is
 * trimmed. Anything unexpected is a hard error — the generator never guesses
 * or silently drops a record.
 *
 * Requires Node >= 22.18 (imports the app's TypeScript id module directly via
 * Node's built-in type stripping, so app and generator share one definition
 * of id ordering).
 */
import { formatHymnTitle } from "./hymn-title.mjs";
import { compareHymnIds, normaliseHymnNumber } from "../../src/hymns/hymn-id.ts";

export const SECTION_ORDER = ["Notation", "Lyrics", "Scriptures", "Topics", "Stakeholders", "Copyright", "Disclaimers"];

/**
 * Source records that are known to be invalid and are excluded on purpose.
 * Each must still fail validation — if one ever becomes valid the generator
 * stops so the exclusion can be reviewed rather than silently kept.
 */
export const KNOWN_INVALID_HYMNS = Object.freeze({
  "99998": "Test entry (\"Another Bryan Test\") with no lyrics",
  "20228": "Placeholder record: title \"N/A\", no lyrics, all metadata null",
});

const CREDIT_ROLES = ["Lyricist", "Composer", "Arranger", "Copyright Holder", "Copyright Manager", "Owner"];
const RIGHTS_ROLES = new Set(["Copyright Holder", "Copyright Manager", "Owner"]);
/** Headings that may legitimately carry no lyric: they are singing instructions, not stanzas. */
const PERFORMANCE_NOTE_LABELS = new Set(["Round"]);
const PLACEHOLDER_TITLES = /^(n\/a|null|untitled|tbd)$/i;

export class HymnFormatError extends Error {
  constructor(id, problem) {
    super(`${id}: ${problem}`);
    this.name = "HymnFormatError";
    this.hymnId = id;
    this.problem = problem;
  }
}

function stanzaKind(label) {
  if (/^Verse \d+$/.test(label)) return "verse";
  if (/^(Chorus|Refrain|Last Chorus)$/.test(label)) return "chorus";
  if (/^(Coda|Amen|Sanctus|Round)$/.test(label)) return "other";
  return null;
}

const nonEmptyLines = (body) => body.split("\n").map((line) => line.trim()).filter(Boolean);
const nullable = (value) => (value === undefined || value.trim() === "" || value.trim() === "null" ? null : value.trim());

/** Splits a document into its H1 and "## " sections, failing on anything outside that shape. */
function splitSections(id, text) {
  const lines = text.split("\n");
  let i = 0;
  while (i < lines.length && lines[i].trim() === "") i++;
  const h1 = /^# (\S+) - (.*)$/.exec(lines[i] ?? "");
  if (!h1) throw new HymnFormatError(id, `first line is not "# <id> - <title>": ${JSON.stringify((lines[i] ?? "").slice(0, 80))}`);

  const sections = [];
  let current = null;
  for (const line of lines.slice(i + 1)) {
    const heading = /^## (.+)$/.exec(line);
    if (heading) {
      current = { name: heading[1].trim(), lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    } else if (line.trim() !== "") {
      throw new HymnFormatError(id, `unexpected text before the first section: ${JSON.stringify(line.slice(0, 80))}`);
    }
  }
  const names = sections.map((s) => s.name);
  if (names.join("|") !== SECTION_ORDER.join("|")) {
    throw new HymnFormatError(id, `sections must be exactly ${SECTION_ORDER.join(", ")} in that order; found ${names.join(", ") || "none"}`);
  }
  return {
    headingId: h1[1],
    rawTitle: h1[2],
    sections: Object.fromEntries(sections.map((s) => [s.name, s.lines.join("\n")])),
  };
}

function parseNotation(id, body) {
  const lines = nonEmptyLines(body);
  if (lines.length !== 1) throw new HymnFormatError(id, `Notation must be a single line; found ${lines.length}`);
  const m = /^(.+?) - (.+?) on (.+?) - (.+)$/.exec(lines[0]);
  if (!m) throw new HymnFormatError(id, `Notation not in "<key> - <time> on <beat> - <solfa>" form: ${JSON.stringify(lines[0])}`);
  return { raw: lines[0], key: nullable(m[1]), timeSignature: nullable(m[2]), startingBeat: nullable(m[3]), startingNote: nullable(m[4]) };
}

function parseLyrics(id, body) {
  const blocks = [];
  let current = null;
  const flush = () => {
    if (!current) return;
    // Only the blank space around the stanza is trimmed; the lyric itself is verbatim.
    const text = current.lines.join("\n").trim();
    if (text === "") {
      if (!PERFORMANCE_NOTE_LABELS.has(current.label)) throw new HymnFormatError(id, `empty verse "${current.label}"`);
      blocks.push({ type: "note", label: current.label });
    } else {
      blocks.push({ type: "stanza", label: current.label, kind: current.kind, text });
    }
  };
  for (const line of body.split("\n")) {
    const heading = /^### (.+)$/.exec(line);
    if (heading) {
      flush();
      const label = heading[1].trim();
      const kind = stanzaKind(label);
      if (!kind) throw new HymnFormatError(id, `unsupported lyric heading "${label}"`);
      current = { label, kind, lines: [] };
    } else if (/^#/.test(line)) {
      throw new HymnFormatError(id, `unexpected heading inside Lyrics: ${JSON.stringify(line.slice(0, 80))}`);
    } else if (current) {
      current.lines.push(line);
    } else if (line.trim() !== "") {
      throw new HymnFormatError(id, `lyric text before the first stanza heading: ${JSON.stringify(line.slice(0, 80))}`);
    }
  }
  flush();
  if (!blocks.some((b) => b.type === "stanza")) throw new HymnFormatError(id, "no verses");
  return blocks;
}

function parseList(id, section, body, pattern, map) {
  return nonEmptyLines(body).map((line) => {
    const m = pattern.exec(line);
    if (!m) throw new HymnFormatError(id, `malformed ${section} line: ${JSON.stringify(line.slice(0, 100))}`);
    return map(m);
  });
}

/**
 * Strict, informational copyright classification. "public-domain" only when
 * the statement is exactly "Public Domain" (optionally followed by "This hymn
 * is free to use"), at least one rights holder is recorded and every rights
 * holder is "Public Domain", and the disclaimer imposes no conditions.
 * Anything else — including ambiguous or contradictory records — is
 * "restricted". Never used to exclude or hide hymns.
 */
export function classifyCopyright(statement, credits, disclaimers) {
  const [first, second, ...rest] = statement;
  const rights = credits.filter((c) => RIGHTS_ROLES.has(c.role));
  const isPublicDomain =
    first === "Public Domain" &&
    (second === undefined || /^\(?this hymn is free to use\)?$/i.test(second)) &&
    rest.length === 0 &&
    rights.length > 0 &&
    rights.every((c) => c.name === "Public Domain") &&
    (disclaimers.length === 0 || (disclaimers.length === 1 && /^none$/i.test(disclaimers[0])));
  return isPublicDomain ? "public-domain" : "restricted";
}

/** Parses one Markdown hymn. `fileId` is the filename without ".md". Throws HymnFormatError on any structural problem. */
export function parseHymnMarkdown(fileId, source) {
  if (source.includes("\r")) throw new HymnFormatError(fileId, "contains carriage returns; expected LF line endings");
  const text = source.replace(/^﻿/, "");
  const { headingId, rawTitle, sections } = splitSections(fileId, text);
  if (headingId !== fileId) throw new HymnFormatError(fileId, `heading id "${headingId}" does not match the filename`);
  const sourceTitle = rawTitle.trim();
  if (!sourceTitle || PLACEHOLDER_TITLES.test(sourceTitle)) throw new HymnFormatError(fileId, `missing title (${JSON.stringify(rawTitle)})`);

  const notation = parseNotation(fileId, sections.Notation);
  const blocks = parseLyrics(fileId, sections.Lyrics);
  const scriptures = parseList(fileId, "Scriptures", sections.Scriptures, /^- \[(.+)\]\((https?:\/\/[^\s)]+)\)$/, (m) => ({ reference: m[1], url: m[2] }));
  const topics = parseList(fileId, "Topics", sections.Topics, /^- (.+)$/, (m) => m[1].trim());
  const rolePattern = new RegExp(`^- (.+) \\((${CREDIT_ROLES.join("|")})\\)$`);
  const credits = parseList(fileId, "Stakeholders", sections.Stakeholders, rolePattern, (m) => ({ name: m[1].trim(), role: m[2] }));
  const statement = nonEmptyLines(sections.Copyright);
  const disclaimers = nonEmptyLines(sections.Disclaimers);

  // Fixed key order -> byte-identical JSON on every run.
  return {
    id: fileId,
    title: formatHymnTitle(sourceTitle),
    sourceTitle,
    notation,
    blocks,
    scriptures,
    topics,
    credits,
    copyright: { statement, classification: classifyCopyright(statement, credits, disclaimers) },
    disclaimers,
  };
}

/**
 * Converts a whole source directory listing into the library.
 * @param {Array<{ name: string, text: string }>} files  every entry of the source dir
 * @param {{ knownInvalid?: Record<string, string> }} [options]
 * @returns {{ hymns: object[], excluded: Array<{id: string, reason: string, problem: string}>, report: object }}
 * Throws one Error listing every problem when anything other than a known-invalid record fails.
 */
export function buildLibrary(files, { knownInvalid = KNOWN_INVALID_HYMNS } = {}) {
  const errors = [];
  const hymns = [];
  const excluded = [];
  const seen = new Map();
  const ignored = files.filter((f) => !f.name.endsWith(".md")).map((f) => f.name);
  const markdown = files.filter((f) => f.name.endsWith(".md"));

  for (const file of markdown) {
    const id = file.name.slice(0, -3);
    const canonical = normaliseHymnNumber(id);
    if (canonical === null) { errors.push(`${id}: filename is not a hymn number`); continue; }
    if (canonical !== id) { errors.push(`${id}: non-canonical id (expected "${canonical}")`); continue; }
    const key = id.toUpperCase();
    if (seen.has(key)) { errors.push(`${id}: duplicate hymn id (also ${seen.get(key)}.md)`); continue; }
    seen.set(key, id);

    try {
      const hymn = parseHymnMarkdown(id, file.text);
      if (Object.prototype.hasOwnProperty.call(knownInvalid, id)) {
        errors.push(`${id}: listed as known-invalid but now parses as a valid hymn — review KNOWN_INVALID_HYMNS`);
        continue;
      }
      hymns.push(hymn);
    } catch (error) {
      if (!(error instanceof HymnFormatError)) throw error;
      if (Object.prototype.hasOwnProperty.call(knownInvalid, id)) excluded.push({ id, reason: knownInvalid[id], problem: error.problem });
      else errors.push(error.message);
    }
  }
  if (errors.length) {
    throw new Error(`Hymn conversion failed with ${errors.length} problem(s):\n  ${errors.join("\n  ")}`);
  }

  hymns.sort((a, b) => compareHymnIds(a.id, b.id));
  excluded.sort((a, b) => compareHymnIds(a.id, b.id));

  const outOfOrder = hymns.filter((h) => {
    const nums = h.blocks.filter((b) => b.type === "stanza" && b.kind === "verse").map((b) => Number(b.label.slice(6)));
    return nums.some((n, i) => n !== i + 1);
  });
  const report = {
    sourceMarkdownFiles: markdown.length,
    ignoredNonMarkdownFiles: ignored,
    generatedHymns: hymns.length,
    excluded,
    copyrightClassification: {
      "public-domain": hymns.filter((h) => h.copyright.classification === "public-domain").length,
      restricted: hymns.filter((h) => h.copyright.classification === "restricted").length,
    },
    hymnsWithOutOfSequenceVerseNumbers: outOfOrder.map((h) => h.id),
    hymnsWithPerformanceNotes: hymns.filter((h) => h.blocks.some((b) => b.type === "note")).map((h) => h.id),
  };
  return { hymns, excluded, report };
}

const GENERATED_NOTICE = "AUTO-GENERATED by scripts/generate-hymns-data.mjs from assets/hymns — do not edit by hand.";

/**
 * Renders the library to output files, keyed by path relative to the data
 * dir. Pure and deterministic: same hymns in -> byte-identical files out.
 */
export function renderLibraryFiles(hymns) {
  const files = new Map();
  const summaries = hymns.map((h) => JSON.stringify({ id: h.id, title: h.title, aliases: h.aliases, altTitles: h.altTitles }));
  files.set("index.json", summaries.length ? `[\n${summaries.join(",\n")}\n]\n` : "[]\n");
  for (const hymn of hymns) files.set(`songs/${hymn.id}.json`, `${JSON.stringify(hymn)}\n`);

  const loaderLines = hymns.map((h) => `  ${JSON.stringify(h.id)}: () => require(${JSON.stringify(`./songs/${h.id}.json`)}),`);
  files.set(
    "loaders.ts",
    [
      `// ${GENERATED_NOTICE}`,
      "//",
      "// One statically resolvable require() per hymn, each wrapped in a function:",
      "// Metro bundles every song as its own module but only evaluates a module",
      "// the first time it is required, so a hymn's JSON is materialised only",
      "// when that hymn is opened — never when the list or search loads.",
      'import type { Hymn } from "../types";',
      "",
      "export type HymnLoader = () => Hymn;",
      "",
      loaderLines.length
        ? `export const HYMN_LOADERS: Readonly<Record<string, HymnLoader>> = {\n${loaderLines.join("\n")}\n};`
        : "export const HYMN_LOADERS: Readonly<Record<string, HymnLoader>> = {};",
      "",
    ].join("\n"),
  );
  return files;
}
