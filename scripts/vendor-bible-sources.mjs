#!/usr/bin/env node
/**
 * Copies the clean Bible source files from the archived Jerur app into this
 * repository (assets/bible-sources/), so Bible data can be regenerated from
 * a checked-in, reproducible source without any absolute paths.
 *
 *   npm run bible:vendor -- --from <path-to>/jerur/assets/data/bibles
 *
 * Only the approved translations are vendored (KJV, ASV, WEB, YLT) plus the
 * book list and version names. Each file is stored gzip-compressed (~6 MB
 * total instead of ~28 MB) and its SHA-256 (of the original, uncompressed
 * file) is pinned in assets/bible-sources/sources.json; the generator
 * refuses to run if a vendored file doesn't match its pinned hash.
 *
 * Use the JavaScript sources in `bibles/`, NOT the sibling `bibles json/`
 * folder: those JSON copies are corrupted (every bare word "field" in the
 * verse text was wrapped in quotes, so they neither parse nor match the
 * real text).
 *
 * Re-run only when deliberately updating the source; this is not part of
 * the normal build.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { SOURCE_FILES } from "./lib/bible-source.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VENDOR_DIR = path.join(REPO_ROOT, "assets/bible-sources");

function main() {
  const fromIndex = process.argv.indexOf("--from");
  const from = fromIndex === -1 ? null : process.argv[fromIndex + 1];
  if (!from) throw new Error("Usage: npm run bible:vendor -- --from <jerur>/assets/data/bibles");
  const sourceDir = path.resolve(process.cwd(), from);
  if (path.basename(sourceDir) === "bibles json") throw new Error('Refusing to vendor from "bibles json": those files are corrupted. Use the sibling "bibles" folder.');

  fs.mkdirSync(VENDOR_DIR, { recursive: true });
  const manifest = { origin: "Jerur archive app: assets/data/bibles (clean JavaScript sources)", files: {} };
  for (const name of SOURCE_FILES) {
    const raw = fs.readFileSync(path.join(sourceDir, name));
    const sha256 = crypto.createHash("sha256").update(raw).digest("hex");
    // Default zlib gzip header has mtime 0 and no filename -> byte-identical output for identical input.
    fs.writeFileSync(path.join(VENDOR_DIR, `${name}.gz`), zlib.gzipSync(raw, { level: 9 }));
    manifest.files[name] = { sha256, bytes: raw.length };
    console.log(`[bible] vendored ${name} (${raw.length} bytes, sha256 ${sha256.slice(0, 12)}…)`);
  }
  fs.writeFileSync(path.join(VENDOR_DIR, "sources.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`[bible] wrote ${path.relative(REPO_ROOT, path.join(VENDOR_DIR, "sources.json"))}`);
}

try {
  main();
} catch (error) {
  console.error(`[bible] ${error.message}`);
  process.exit(1);
}
