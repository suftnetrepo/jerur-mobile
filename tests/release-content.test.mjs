/**
 * The release content guard (scripts/verify-release-content.mjs) that every
 * production bundle runs through metro.config.js: complete content passes,
 * an empty or partial hymn library or Bible fails.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { EXPECTED_HYMNS, assertReleaseContent, verifyReleaseContent, verifyReleaseEnv } from "../scripts/verify-release-content.mjs";

const ROOT = path.resolve(".");
const hymnsPresent = JSON.parse(fs.readFileSync(path.join(ROOT, "src/hymns/data/index.json"), "utf8")).length === EXPECTED_HYMNS;

/** A copy of the generated data (hymns + Bible) to break on purpose. */
function copyGenerated(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "release-content-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const sub of ["src/hymns/data", "src/bible/data"]) fs.cpSync(path.join(ROOT, sub), path.join(dir, sub), { recursive: true });
  return dir;
}

test("this checkout's content is complete", { skip: hymnsPresent ? false : "hymn source not present on this checkout" }, () => {
  assert.deepEqual(assertReleaseContent(ROOT), { hymns: 2640, bibleBookFiles: 264 });
});

test("an empty hymn library fails", (t) => {
  const dir = copyGenerated(t);
  fs.writeFileSync(path.join(dir, "src/hymns/data/index.json"), "[]\n");
  assert.throws(() => assertReleaseContent(dir), /index\.json lists 0 hymns, expected 2640/);
});

test("a missing hymn file or Bible book fails", { skip: hymnsPresent ? false : "hymn source not present on this checkout" }, (t) => {
  const dir = copyGenerated(t);
  fs.rmSync(path.join(dir, "src/hymns/data/songs/008.json"));
  fs.rmSync(path.join(dir, "src/bible/data/web/romans.json"));
  const { problems } = verifyReleaseContent(dir);
  assert.ok(problems.some((p) => p.includes("songs/008.json") && p.includes("missing")), problems.join("\n"));
  assert.ok(problems.some((p) => p.includes("web/romans.json") && p.includes("missing")), problems.join("\n"));
});

test("a missing translation or loader fails", (t) => {
  const dir = copyGenerated(t);
  fs.rmSync(path.join(dir, "src/bible/data/ylt"), { recursive: true });
  const loaders = path.join(dir, "src/bible/data/loaders.ts");
  fs.writeFileSync(loaders, fs.readFileSync(loaders, "utf8").replace('43: () => require("./kjv/john.json"),', ""));
  const { problems } = verifyReleaseContent(dir);
  assert.ok(problems.some((p) => p.includes("ylt/genesis.json")));
  assert.ok(problems.some((p) => p === "bible: loaders.ts has no loader for kjv/john.json"));
});

test("metro.config.js runs the guard for production bundles only", () => {
  const config = fs.readFileSync(path.join(ROOT, "metro.config.js"), "utf8");
  assert.match(config, /verify-release-content\.mjs/);
  const { isProductionBundle } = new Function("require", "module", "__dirname", "process",
    `${config.replace(/if \(isProductionBundle\(process\.argv\)\) \{[\s\S]*?\n\}\n/, "").replace("module.exports = getDefaultConfig(__dirname);", "")}; return { isProductionBundle };`,
  )(() => ({ getDefaultConfig: () => ({}), spawnSync: () => ({}), join: () => "" }), {}, ROOT, process);
  assert.equal(isProductionBundle(["node", "expo", "export:embed", "--platform", "ios", "--dev", "false"]), true);
  assert.equal(isProductionBundle(["node", "expo", "export:embed", "--platform", "ios", "--dev", "true"]), false);
  assert.equal(isProductionBundle(["node", "expo", "export", "--platform", "android"]), true);
  assert.equal(isProductionBundle(["node", "expo", "export", "--dev"]), false);
  assert.equal(isProductionBundle(["node", "expo", "start", "--dev-client"]), false);
  assert.equal(isProductionBundle(["node", "expo", "run:ios"]), false);
});

test("production server addresses are accepted, development and malformed ones refused", () => {
  const good = { EXPO_PUBLIC_JERUR_BASE_URL: "https://jerur.com/api", EXPO_PUBLIC_CHURCH_SITE_URL: "https://winnerschapelpeterborough.org" };
  assert.deepEqual(verifyReleaseEnv(good), []);
  for (const bad of [
    { EXPO_PUBLIC_JERUR_BASE_URL: "http://localhost:8787/api" },
    { EXPO_PUBLIC_JERUR_BASE_URL: "https://192.168.1.74/api" },
    { EXPO_PUBLIC_JERUR_BASE_URL: "https://jerur.com" },
    { EXPO_PUBLIC_CHURCH_SITE_URL: "https://jerur.com/api" }, // posted to /api/api/… and got 404
    { EXPO_PUBLIC_CHURCH_SITE_URL: "" },
  ]) {
    assert.equal(verifyReleaseEnv({ ...good, ...bad }).length, 1, JSON.stringify(bad));
  }
});
