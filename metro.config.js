// Expo's default Metro config, plus one guard: a production JS bundle (native
// release builds via `expo export:embed --dev false`, EAS builds, and
// `expo export` / EAS Update) must contain the complete hymn library and all
// four Bible translations, and real server addresses. Development
// (`expo start`) is never affected.
// See scripts/verify-release-content.mjs.
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

function isProductionBundle(argv) {
  const devIndex = argv.indexOf("--dev");
  const devValue = devIndex > -1 ? argv[devIndex + 1] : undefined;
  if (argv.includes("export:embed")) return devValue === "false";
  if (argv.includes("export")) return devIndex === -1 || devValue === "false";
  return false;
}

if (isProductionBundle(process.argv)) {
  const result = spawnSync(process.execPath, [path.join(__dirname, "scripts/verify-release-content.mjs"), "--env"], { stdio: "inherit" });
  if (result.status !== 0) {
    throw new Error("Release content check failed (see above): refusing to build a production bundle with missing content or wrong server addresses.");
  }
}

module.exports = getDefaultConfig(__dirname);
