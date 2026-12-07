/** The light/dark theme contract. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import ts from "typescript";
import { DEFAULT_THEME, readStoredTheme, resolveTheme, THEME_NAMES, THEME_OPTIONS, THEMES } from "../src/theme/themes";

test("exactly light and dark, light by default, with sun and moon", () => {
  assert.deepEqual([...THEME_NAMES], ["light", "dark"]);
  assert.deepEqual(Object.keys(THEMES), ["light", "dark"]);
  assert.equal(DEFAULT_THEME, "light");
  assert.deepEqual(THEME_OPTIONS.map((o) => [o.label, o.icon]), [["Light", "sun"], ["Dark", "moon"]]);
  assert.deepEqual(Object.keys(THEMES.light).sort(), Object.keys(THEMES.dark).sort());
});

test("the approved palettes are unchanged", () => {
  assert.deepEqual([THEMES.light.paper, THEMES.light.indigo, THEMES.light.gold], ["#FCFBF7", "#1B2340", "#D9A441"]);
  assert.deepEqual([THEMES.dark.paper, THEMES.dark.indigo, THEMES.dark.gold], ["#0D1B21", "#18B7B2", "#52D7D2"]);
});

test("saved choices from earlier versions: dark is kept, everything else becomes light", () => {
  assert.equal(readStoredTheme("dark"), "dark");
  assert.equal(readStoredTheme("light"), "light");
  for (const old of ["classic", "ocean", "forest", "royal", "rose", "midnight", "system", "auto", "junk"]) {
    assert.equal(readStoredTheme(old), "light", old);
  }
  assert.equal(readStoredTheme(null), null);
  assert.equal(readStoredTheme(""), null);
});

test("member's choice, then church default, then light", () => {
  assert.equal(resolveTheme("light", "dark"), "light");
  assert.equal(resolveTheme("dark", "light"), "dark");
  assert.equal(resolveTheme(null, "dark"), "dark");
  for (const value of ["light", "classic", "midnight", "system", "", undefined, null]) {
    assert.equal(resolveTheme(null, value), "light", String(value));
  }
});

const sources = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? sources(`${dir}/${entry.name}`) : /\.tsx?$/.test(entry.name) ? [`${dir}/${entry.name}`] : [],
  );

// A colour read when a module loads never changes on a theme switch.
test("no screen or component copies theme colours at module load", () => {
  const live = new Set(["COLORS", "ICON_TONES", "FORM_FIELD_COLORS", "isDarkTheme"]);
  const found = [];
  for (const file of [...sources("app"), ...sources("src")].filter((f) => !f.startsWith("src/theme/"))) {
    const text = readFileSync(file, "utf8");
    if (!/theme\/colors["']/.test(text)) continue;
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    // Only names this file imports from the theme (not local namesakes).
    const imported = new Set(
      source.statements
        .filter((s) => ts.isImportDeclaration(s) && /theme\/colors$/.test(s.moduleSpecifier.text))
        .flatMap((s) => s.importClause.namedBindings.elements.map((e) => e.name.text)),
    );
    const visit = (node) => {
      if (ts.isFunctionLike(node) || ts.isImportDeclaration(node) || ts.isTypeNode(node)) return;
      if (ts.isIdentifier(node) && live.has(node.text) && imported.has(node.text)) {
        found.push(`${file}:${source.getLineAndCharacterOfPosition(node.pos).line + 1} ${node.text}`);
      }
      ts.forEachChild(node, visit);
    };
    ts.forEachChild(source, visit);
  }
  assert.deepEqual(found, []);
});

test("only the theme module decides the appearance", () => {
  const offenders = [...sources("app"), ...sources("src")].filter((file) =>
    /\buseColorScheme\b|Appearance\.(getColorScheme|addChangeListener)/.test(readFileSync(file, "utf8")),
  );
  assert.deepEqual(offenders, []);
});
