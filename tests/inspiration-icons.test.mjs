import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => JSON.parse(fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));

// A name Ionicons doesn't know is drawn as "?".
test("every inspiration category icon exists in Ionicons", () => {
  const glyphs = read("node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json");
  const data = read("assets/data/bible-inspiration.json");
  const missing = (data.categories ?? data).filter((c) => !(c.icon in glyphs)).map((c) => `${c.id}: ${c.icon}`);
  assert.deepEqual(missing, []);
});
