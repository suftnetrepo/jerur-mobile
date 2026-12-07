import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

// fluent-styles draws a `primary` button cyan, which is not in either theme.
test("no button uses the library's primary colour", () => {
  const offenders = ["app", "src"].flatMap((dir) =>
    fs.readdirSync(path.join(root, dir), { recursive: true })
      .filter((file) => file.endsWith(".tsx"))
      .map((file) => path.join(dir, file))
      .filter((file) => /<StyledButton\b[^>]*?\sprimary(\s|\/?>)/.test(fs.readFileSync(path.join(root, file), "utf8"))));
  assert.deepEqual(offenders, []);
});
