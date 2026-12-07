#!/usr/bin/env node
/**
 * EAS build hook (package.json "eas-build-pre-install"): restores the hymn
 * Markdown source, which is deliberately not in Git, from a private EAS
 * file environment variable before dependencies are installed, so
 * `postinstall` can generate the full hymn library on the build server.
 *
 * Expected variable: JERUR_HYMNS_ARCHIVE, an EAS *file* variable (visibility
 * "secret") holding a .tar.gz of the hymn files, created from the repo root with
 *   tar -czf hymns.tar.gz -C assets hymns
 * EAS exposes a file variable as a path to the file. Creating it uploads the
 * hymn texts to EAS, so it needs the project owner's approval first.
 *
 * Without the variable this hook does nothing; a production bundle then fails
 * the release content check (metro.config.js) rather than shipping an empty
 * hymn library. Uses only Node built-ins and the system tar (it runs before
 * npm install).
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const archive = process.env.JERUR_HYMNS_ARCHIVE;
const target = path.join(REPO_ROOT, "assets");

if (!archive) {
  console.log("[hymns] JERUR_HYMNS_ARCHIVE is not set: no hymn source restored (production bundles will refuse to build).");
  process.exit(0);
}
if (!fs.existsSync(archive)) {
  console.error(`[hymns] JERUR_HYMNS_ARCHIVE points to a file that does not exist.`);
  process.exit(1);
}
const result = spawnSync("tar", ["-xzf", archive, "-C", target], { stdio: "inherit" });
if (result.status !== 0) process.exit(result.status ?? 1);
const count = fs.existsSync(path.join(target, "hymns")) ? fs.readdirSync(path.join(target, "hymns")).filter((f) => f.endsWith(".md")).length : 0;
if (count === 0) {
  console.error("[hymns] The archive did not contain a hymns/ folder of .md files.");
  process.exit(1);
}
console.log(`[hymns] Restored ${count} hymn source files into assets/hymns.`);
