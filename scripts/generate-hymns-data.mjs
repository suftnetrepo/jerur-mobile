#!/usr/bin/env node
/**
 * Generates the hymn library from the Markdown hymnal.
 *
 *   npm run hymns:generate            assets/hymns/*.md -> src/hymns/data/
 *   npm run hymns:check               fail if src/hymns/data/ is out of date (writes nothing)
 *   npm run hymns:duplicates          list the merged duplicate numbers (writes nothing)
 *
 * Duplicate records are merged here, at build time (scripts/lib/hymn-dedup.mjs).
 *
 * Outputs (all generated — never edit by hand):
 *   src/hymns/data/index.json         [{ id, title, aliases?, altTitles? }] naturally sorted — the only data the list/search touches
 *   src/hymns/data/songs/<id>.json    one full hymn per file
 *   src/hymns/data/loaders.ts         { [id]: () => require("./songs/<id>.json") } — lazy, statically resolvable
 *
 * Options:
 *   --source <dir>            source directory            (default: assets/hymns)
 *   --out <dir>               output data directory       (default: src/hymns/data)
 *   --check                   compare instead of writing; exit 1 on any difference
 *   --allow-missing-source    if the source dir is absent, keep any existing output, or write an
 *                             empty library so a fresh checkout still builds (used by postinstall)
 *   --quiet                   only print errors and warnings
 *
 * Paths are resolved relative to the repository, never absolute, and output
 * is byte-for-byte deterministic for unchanged input.
 *
 * DISTRIBUTION NOTE: assets/hymns and the generated lyric files are kept out
 * of Git (.gitignore) until the project owner authorises publishing the hymn
 * texts; the GitHub repository is public. Builds made on a machine that has
 * the source include all hymns. A checkout without it builds with an empty
 * hymn library (the list shows an empty state) and prints a warning here.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deduplicateHymns } from "./lib/hymn-dedup.mjs";
import { buildLibrary, renderLibraryFiles } from "./lib/hymn-markdown.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function parseArgs(argv) {
  const args = { source: "assets/hymns", out: "src/hymns/data", check: false, allowMissingSource: false, quiet: false, listDuplicates: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--source") args.source = argv[++i];
    else if (arg === "--out") args.out = argv[++i];
    else if (arg === "--check") args.check = true;
    else if (arg === "--allow-missing-source") args.allowMissingSource = true;
    else if (arg === "--quiet") args.quiet = true;
    else if (arg === "--list-duplicates") args.listDuplicates = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!args.source || !args.out) throw new Error("--source and --out need a directory");
  return args;
}

function readSource(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort()
    .map((name) => ({ name, text: fs.readFileSync(path.join(dir, name), "utf8") }));
}

/** Every generated path currently on disk under outDir (relative, "/"-separated). */
function existingOutputs(outDir) {
  const found = [];
  for (const name of ["index.json", "loaders.ts"]) if (fs.existsSync(path.join(outDir, name))) found.push(name);
  const songsDir = path.join(outDir, "songs");
  if (fs.existsSync(songsDir)) {
    for (const name of fs.readdirSync(songsDir)) if (name.endsWith(".json")) found.push(`songs/${name}`);
  }
  return found;
}

function writeOutputs(outDir, files) {
  fs.mkdirSync(path.join(outDir, "songs"), { recursive: true });
  let written = 0;
  let removed = 0;
  for (const rel of existingOutputs(outDir)) {
    if (!files.has(rel)) {
      fs.rmSync(path.join(outDir, rel));
      removed++;
    }
  }
  for (const [rel, content] of files) {
    const target = path.join(outDir, rel);
    // Skip unchanged files so re-runs don't touch mtimes (keeps Metro's cache warm).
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
  const sourceDir = path.resolve(REPO_ROOT, args.source);
  const outDir = path.resolve(REPO_ROOT, args.out);
  const log = (...msg) => { if (!args.quiet) console.log(...msg); };

  if (!fs.existsSync(sourceDir)) {
    if (!args.allowMissingSource) throw new Error(`Hymn source directory not found: ${path.relative(REPO_ROOT, sourceDir)}`);
    const hasOutput = fs.existsSync(path.join(outDir, "index.json")) && fs.existsSync(path.join(outDir, "loaders.ts"));
    if (hasOutput) {
      log(`[hymns] Source ${args.source} not present; keeping the existing generated library.`);
      return;
    }
    console.warn(`[hymns] WARNING: source ${args.source} not present — writing an EMPTY hymn library so the app still builds.`);
    console.warn("[hymns]          Add the hymn Markdown files and run `npm run hymns:generate` to include hymns.");
    writeOutputs(outDir, renderLibraryFiles([]));
    return;
  }

  const { hymns, report } = buildLibrary(readSource(sourceDir));
  const { visible, groups, report: dedup } = deduplicateHymns(hymns);
  const files = renderLibraryFiles(visible);

  if (args.listDuplicates) {
    for (const group of groups) {
      const from = group.contentFrom === group.id ? "" : ` (lyrics from ${group.contentFrom})`;
      console.log(`${group.id} <- ${group.hidden.join(", ")}${from}  ${visible.find((h) => h.id === group.id).title}`);
    }
    return;
  }

  if (args.check) {
    const problems = checkOutputs(outDir, files);
    if (problems.length) {
      console.error(`[hymns] Generated data is out of date (${problems.length} difference(s)), e.g.:\n  ${problems.slice(0, 10).join("\n  ")}`);
      console.error("[hymns] Run `npm run hymns:generate`.");
      process.exit(1);
    }
    log(`[hymns] OK — ${visible.length} hymns up to date (${dedup.duplicatesHidden} duplicates merged from ${hymns.length}).`);
    return;
  }

  const { written, removed } = writeOutputs(outDir, files);
  log(`[hymns] Source: ${report.sourceMarkdownFiles} Markdown file(s) in ${args.source}`);
  if (report.ignoredNonMarkdownFiles.length) log(`[hymns] Ignored non-Markdown files: ${report.ignoredNonMarkdownFiles.join(", ")}`);
  log(`[hymns] Valid hymns: ${dedup.originalHymns}; duplicates merged: ${dedup.duplicatesHidden} (${dedup.duplicateGroups} group(s))`);
  log(`[hymns] Generated: ${dedup.visibleHymns} hymn(s) -> ${args.out} (${written} file(s) written, ${removed} stale file(s) removed)`);
  log(`[hymns] Kept as distinct: ${dedup.distinctSharedTitleHymns} hymns sharing ${dedup.sharedTitles} titles; ${dedup.distinctNumberedVariants} numbered variants`);
  log(`[hymns] Excluded: ${report.excluded.length}`);
  for (const e of report.excluded) log(`[hymns]   - ${e.id}: ${e.reason} [${e.problem}]`);
  log(
    `[hymns] Copyright metadata (informational, not used for filtering): ` +
      `${report.copyrightClassification["public-domain"]} public-domain, ${report.copyrightClassification.restricted} restricted`,
  );
  log(`[hymns] Verse numbers out of sequence (source order kept): ${report.hymnsWithOutOfSequenceVerseNumbers.length}`);
  log(`[hymns] Hymns with performance notes: ${report.hymnsWithPerformanceNotes.join(", ") || "none"}`);
}

try {
  main();
} catch (error) {
  console.error(`[hymns] ${error.message}`);
  process.exit(1);
}
