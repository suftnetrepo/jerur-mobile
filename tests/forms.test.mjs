import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = new URL("..", import.meta.url).pathname;
const sources = ["app", "src"].flatMap((dir) =>
  readdirSync(join(root, dir), { recursive: true })
    .filter((file) => file.endsWith(".tsx") && !file.startsWith("components/forms"))
    .map((file) => ({ file: `${dir}/${file}`, text: readFileSync(join(root, dir, file), "utf8") })),
);

// StyledTextInput replaces its own padding, height and colours with any
// `style` prop, so screens use FormInput, which does not accept one.
test("screens use the shared form input and keyboard containers", () => {
  const offenders = sources
    .filter(({ text }) => /<StyledTextInput\b|<StyledForm\.Input\b|<KeyboardAvoidingView\b/.test(text))
    .map(({ file }) => file);
  assert.deepEqual(offenders, []);
});
