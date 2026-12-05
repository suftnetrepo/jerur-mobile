#!/usr/bin/env node
/**
 * Generates the Bible library from the vendored sources in assets/bible-sources.
 *
 *   npm run bible:generate          assets/bible-sources -> src/bible/data/
 *   npm run bible:check             fail if src/bible/data/ is out of date (writes nothing)
 *
 * Outputs (all generated — never edit by hand):
 *   src/bible/data/metadata.json        translations (abbreviation + name), 66 books, omitted verses
 *   src/bible/data/verse-counts.json    verses per chapter, per translation
 *   src/bible/data/loaders.ts           { [version]: { [book]: () => require("./<version>/<book>.json") } }
 *   src/bible/data/<version>/<book>.json  { version, book, chapters: [[verse text | null, ...], ...] }
 *                                       4 translations x 66 books = 264 files
 *
 * Options:
 *   --source <dir>    vendored source directory   (default: assets/bible-sources)
 *   --out <dir>       output data directory       (default: src/bible/data)
 *   --check           compare instead of writing; exit 1 on any difference
 *   --report <file>   also write the full conversion/cleanup report as JSON
 *   --quiet           only print errors
 *
 * Every vendored file is verified against the SHA-256 pinned in
 * assets/bible-sources/sources.json before it is read (see
 * scripts/vendor-bible-sources.mjs for how sources are refreshed). Paths are
 * repo-relative and output is byte-for-byte deterministic.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { SOURCE_FILES, VERSIONS, buildBible, parseExportedArray, renderBibleFiles } from "./lib/bible-source.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function parseArgs(argv) {
  const args = { source: "assets/bible-sources", out: "src/bible/data", check: false, report: null, quiet: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--source") args.source = argv[++i];
    else if (arg === "--out") args.out = argv[++i];
    else if (arg === "--report") args.report = argv[++i];
    else if (arg === "--check") args.check = true;
    else if (arg === "--quiet") args.quiet = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!args.source || !args.out) throw new Error("--source and --out need a directory");
  return args;
}

/** Reads and hash-verifies every vendored source file. */
export function readVendoredSources(sourceDir) {
  const manifestPath = path.join(sourceDir, "sources.json");
  if (!fs.existsSync(manifestPath)) throw new Error(`Bible source manifest not found: ${path.relative(REPO_ROOT, manifestPath)}`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const texts = {};
  for (const name of SOURCE_FILES) {
    const pinned = manifest.files?.[name];
    if (!pinned) throw new Error(`sources.json has no entry for ${name}`);
    const raw = zlib.gunzipSync(fs.readFileSync(path.join(sourceDir, `${name}.gz`)));
    const sha256 = crypto.createHash("sha256").update(raw).digest("hex");
    if (sha256 !== pinned.sha256 || raw.length !== pinned.bytes) {
      throw new Error(`${name} does not match its pinned SHA-256 in sources.json — the vendored source has changed`);
    }
    texts[name] = raw.toString("utf8");
  }
  return texts;
}

export function parseSources(texts) {
  return {
    keyEnglish: parseExportedArray(texts["key_english.js"], "KEY_ENGLISH"),
    versionKey: parseExportedArray(texts["bible_version_key.js"], "BIBLE_VERSION"),
    rowsByVersion: Object.fromEntries(VERSIONS.map((v) => [v.id, parseExportedArray(texts[v.file], v.exportName)])),
  };
}

/** Every generated path currently on disk under outDir (relative, "/"-separated). Any subdirectory is a generated translation dir. */
function existingOutputs(outDir) {
  const found = [];
  if (!fs.existsSync(outDir)) return found;
  for (const entry of fs.readdirSync(outDir, { withFileTypes: true })) {
    if (entry.isFile() && ["metadata.json", "verse-counts.json", "loaders.ts"].includes(entry.name)) found.push(entry.name);
    if (entry.isDirectory()) {
      for (const name of fs.readdirSync(path.join(outDir, entry.name))) if (name.endsWith(".json")) found.push(`${entry.name}/${name}`);
    }
  }
  return found;
}

function writeOutputs(outDir, files) {
  let written = 0;
  let removed = 0;
  for (const rel of existingOutputs(outDir)) {
    if (!files.has(rel)) {
      fs.rmSync(path.join(outDir, rel));
      removed++;
    }
  }
  // Drop translation directories left empty (e.g. a translation that is no longer approved).
  if (fs.existsSync(outDir)) {
    for (const entry of fs.readdirSync(outDir, { withFileTypes: true })) {
      const dir = path.join(outDir, entry.name);
      if (entry.isDirectory() && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
    }
  }
  for (const [rel, content] of files) {
    const target = path.join(outDir, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (fs.existsSync(target) && fs.readFileSync(target, "utf8") === content) continue;
    fs.writeFileSync(target, content);
    written++;
  }
  return { written, removed };
}

function checkOutputs(outDir, files) {
  const problems = [];
  for (const [rel, content] of files) {
    const target = path.join(outDir, rel);
    if (!fs.existsSync(target)) problems.push(`missing ${rel}`);
    else if (fs.readFileSync(target, "utf8") !== content) problems.push(`outdated ${rel}`);
  }
  for (const rel of existingOutputs(outDir)) if (!files.has(rel)) problems.push(`stale ${rel}`);
  return problems;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const log = (...msg) => { if (!args.quiet) console.log(...msg); };
  const sourceDir = path.resolve(REPO_ROOT, args.source);
  const outDir = path.resolve(REPO_ROOT, args.out);

  const library = buildBible(parseSources(readVendoredSources(sourceDir)));
  const files = renderBibleFiles(library);
  const bookFiles = [...files.keys()].filter((k) => k.includes("/")).length;

  if (args.report) fs.writeFileSync(path.resolve(process.cwd(), args.report), `${JSON.stringify(library.report, null, 2)}\n`);

  if (args.check) {
    const problems = checkOutputs(outDir, files);
    if (problems.length) {
      console.error(`[bible] Generated data is out of date (${problems.length} difference(s)), e.g.:\n  ${problems.slice(0, 10).join("\n  ")}`);
      console.error("[bible] Run `npm run bible:generate`.");
      process.exit(1);
    }
    log(`[bible] OK — ${VERSIONS.length} translations, ${bookFiles} book files up to date.`);
    return;
  }

  const { written, removed } = writeOutputs(outDir, files);
  log(`[bible] Generated ${VERSIONS.length} translations (${VERSIONS.map((v) => v.id.toUpperCase()).join(", ")}), ${library.books.length} books, ${bookFiles} book files -> ${args.out} (${written} written, ${removed} stale removed)`);
  for (const v of VERSIONS) {
    const r = library.report.versions[v.id];
    const omitted = r.omitted.map((o) => o.ref).join(", ") || "none";
    log(`[bible]   ${v.id.toUpperCase()}: ${r.versesWithText} verses with text; omitted: ${omitted}`);
    if (r.cleanup.versesChanged) {
      log(
        `[bible]   ${v.id.toUpperCase()} cleanup: ${r.cleanup.quotesUnescaped} quotation marks unescaped in ${r.cleanup.versesWithQuotesUnescaped} verses; ` +
          `${r.cleanup.footnotesRemoved} footnotes removed from ${r.cleanup.versesWithFootnotesRemoved} verses; ${r.cleanup.psalmTitleMarkersRemoved.length} stray "&gt;" Psalm-title markers removed`,
      );
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`[bible] ${error.message}`);
    process.exit(1);
  }
}
