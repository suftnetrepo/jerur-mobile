#!/usr/bin/env node
/**
 * Release content guard: a production build must contain the complete hymn
 * library and all four Bible translations. Checks the generated data (not the
 * sources), exactly as Metro will bundle it:
 *
 *  - hymns: index.json lists EXPECTED_HYMNS hymns, loaders.ts has one loader
 *    per listed hymn, and every song file exists and is valid JSON for its id
 *  - Bible: metadata.json lists KJV, ASV, WEB and YLT with 66 books,
 *    verse-counts.json covers them, and loaders.ts points at all 264 book
 *    files, each present and holding the right translation, book and
 *    chapter count
 *
 * Usage: node scripts/verify-release-content.mjs [--root <dir>] [--eas] [--env]
 * --env also checks the server addresses (see verifyReleaseEnv).
 * Exits 1 with a list of problems when anything is missing.
 *
 * Runs automatically for every production JS bundle (see metro.config.js) and
 * on EAS after install (eas-build-post-install), so a release can't ship an
 * empty or partial library.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Unique hymns listed, and the hymn numbers they cover once duplicates are merged (listed + aliases). */
export const EXPECTED_HYMNS = 2640;
export const EXPECTED_HYMN_NUMBERS = 2732;
export const EXPECTED_BIBLE_VERSIONS = ["kjv", "asv", "web", "ylt"];
export const EXPECTED_BIBLE_BOOKS = 66;

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readJson(file, problems) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    problems.push(`${file}: ${error.code === "ENOENT" ? "missing" : `unreadable (${error.message})`}`);
    return undefined;
  }
}

function loaderTargets(file, problems) {
  if (!fs.existsSync(file)) {
    problems.push(`${file}: missing`);
    return [];
  }
  return [...fs.readFileSync(file, "utf8").matchAll(/^\s*"?([^":\s]+)"?:\s*\(\)\s*=>\s*require\("\.\/([^"]+)"\)/gm)].map((m) => ({ key: m[1], target: m[2] }));
}

function checkHymns(root, problems) {
  const dir = path.join(root, "src/hymns/data");
  const index = readJson(path.join(dir, "index.json"), problems);
  if (!Array.isArray(index)) return { hymns: 0 };
  if (index.length !== EXPECTED_HYMNS) problems.push(`hymns: index.json lists ${index.length} hymns, expected ${EXPECTED_HYMNS}`);
  const numbers = index.reduce((total, entry) => total + 1 + (entry.aliases?.length ?? 0), 0);
  if (numbers !== EXPECTED_HYMN_NUMBERS) problems.push(`hymns: index.json covers ${numbers} hymn numbers, expected ${EXPECTED_HYMN_NUMBERS}`);
  const loaders = new Map(loaderTargets(path.join(dir, "loaders.ts"), problems).map((l) => [l.key, l.target]));
  let checked = 0;
  for (const entry of index) {
    const target = loaders.get(entry.id);
    if (!target) {
      problems.push(`hymns: no loader for hymn ${entry.id}`);
      continue;
    }
    const song = readJson(path.join(dir, target), problems);
    if (song && song.id !== entry.id) problems.push(`hymns: ${target} holds hymn ${song.id}, expected ${entry.id}`);
    else if (song) checked++;
  }
  if (loaders.size !== index.length) problems.push(`hymns: loaders.ts has ${loaders.size} loaders for ${index.length} listed hymns`);
  return { hymns: checked };
}

function checkBible(root, problems) {
  const dir = path.join(root, "src/bible/data");
  const metadata = readJson(path.join(dir, "metadata.json"), problems);
  const counts = readJson(path.join(dir, "verse-counts.json"), problems);
  if (!metadata || !counts) return { bibleBookFiles: 0 };
  const versions = (metadata.versions ?? []).map((v) => v.id);
  if (versions.join() !== EXPECTED_BIBLE_VERSIONS.join()) problems.push(`bible: metadata lists translations [${versions}], expected [${EXPECTED_BIBLE_VERSIONS}]`);
  if (metadata.books?.length !== EXPECTED_BIBLE_BOOKS) problems.push(`bible: metadata lists ${metadata.books?.length} books, expected ${EXPECTED_BIBLE_BOOKS}`);
  const loaderSource = fs.existsSync(path.join(dir, "loaders.ts")) ? fs.readFileSync(path.join(dir, "loaders.ts"), "utf8") : "";
  if (!loaderSource) problems.push(`${path.join(dir, "loaders.ts")}: missing`);
  let files = 0;
  for (const version of EXPECTED_BIBLE_VERSIONS) {
    if (counts[version]?.length !== EXPECTED_BIBLE_BOOKS) problems.push(`bible: verse-counts.json has no complete table for ${version}`);
    for (const book of metadata.books ?? []) {
      const rel = `${version}/${book.slug}.json`;
      if (!loaderSource.includes(`${book.number}: () => require("./${rel}")`)) problems.push(`bible: loaders.ts has no loader for ${rel}`);
      const data = readJson(path.join(dir, rel), problems);
      if (!data) continue;
      if (data.version !== version || data.book !== book.number || data.chapters?.length !== book.chapterCount) {
        problems.push(`bible: ${rel} does not hold ${version} ${book.name} (${book.chapterCount} chapters)`);
      } else files++;
    }
  }
  return { bibleBookFiles: files };
}

/** Returns { problems, summary } for the generated content under root. */
export function verifyReleaseContent(root = REPO_ROOT) {
  const problems = [];
  const summary = { ...checkHymns(root, problems), ...checkBible(root, problems) };
  return { problems, summary };
}

/** Throws (with every problem listed) when the content is incomplete. */
export function assertReleaseContent(root = REPO_ROOT) {
  const { problems, summary } = verifyReleaseContent(root);
  if (problems.length) {
    const shown = problems.slice(0, 15).map((p) => `  - ${p}`).join("\n");
    const more = problems.length > 15 ? `\n  … and ${problems.length - 15} more` : "";
    throw new Error(
      `Release content check failed — a production build must include all ${EXPECTED_HYMNS} hymns and all ` +
        `${EXPECTED_BIBLE_VERSIONS.length * EXPECTED_BIBLE_BOOKS} Bible book files.\n${shown}${more}\n` +
        "Put the hymn Markdown files in assets/hymns, then run `npm run hymns:generate` and `npm run bible:generate`.",
    );
  }
  return summary;
}

/**
 * The two server addresses a production bundle is built with. A development
 * or mock address, or the wrong shape, ships an app whose requests all fail.
 * Returns a list of problems.
 */
export function verifyReleaseEnv(env = process.env) {
  const problems = [];
  const url = (name) => {
    const value = env[name]?.trim() ?? "";
    if (!/^https:\/\/[^/]+\.[a-z]{2,}(\/|$)/i.test(value) || /^https:\/\/(localhost|127\.|10\.|192\.168\.)/i.test(value)) {
      problems.push(`${name} must be a public https address, not "${value}"`);
      return null;
    }
    return value.replace(/\/+$/, "");
  };
  const jerur = url("EXPO_PUBLIC_JERUR_BASE_URL");
  const site = url("EXPO_PUBLIC_CHURCH_SITE_URL");
  // src/api/client.ts uses the first as it is; churchSiteClient.ts appends /api to the second.
  if (jerur && !jerur.endsWith("/api")) problems.push("EXPO_PUBLIC_JERUR_BASE_URL must end in /api");
  if (site?.endsWith("/api")) problems.push("EXPO_PUBLIC_CHURCH_SITE_URL must not end in /api (the app adds it)");
  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // --eas: used by the eas-build-post-install hook. Development-client builds load JavaScript from
  // Metro, not from the build, so they are skipped; every other profile must be complete.
  if (process.argv.includes("--eas") && process.env.EAS_BUILD_PROFILE === "development") {
    console.log("[release] EAS development profile: content check skipped (release bundles are still checked by metro.config.js).");
    process.exit(0);
  }
  const rootIndex = process.argv.indexOf("--root");
  const root = rootIndex > -1 ? path.resolve(process.argv[rootIndex + 1]) : REPO_ROOT;
  const envProblems = process.argv.includes("--env") ? verifyReleaseEnv() : [];
  if (envProblems.length) {
    console.error(`[release] Server settings are wrong for a production build:\n${envProblems.map((p) => `  - ${p}`).join("\n")}`);
    process.exit(1);
  }
  try {
    const summary = assertReleaseContent(root);
    console.log(`[release] OK — ${summary.hymns} hymns, ${summary.bibleBookFiles} Bible book files.`);
  } catch (error) {
    console.error(`[release] ${error.message}`);
    process.exit(1);
  }
}
