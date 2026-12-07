import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Android 11+ answers canOpenURL("mailto:"/"tel:") with "no" unless the build
// declares those queries, which blocked every church form with Gmail installed.
test("email and phone links are opened without a canOpenURL pre-check", () => {
  for (const file of ["src/lib/church-email.ts", "app/(app)/contact.tsx", "app/(app)/about.tsx"]) {
    assert.doesNotMatch(read(file), /\.canOpenURL\(/, file);
    assert.match(read(file), /await Linking\.openURL\(/, file);
  }
});
