/**
 * Node module hooks that let the repo's plain-Node tests import app source
 * the way Metro does — no test framework or extra dependencies:
 *
 *  - extensionless relative imports resolve to .ts / .tsx / index.ts
 *    (app code writes `import { x } from "./logic"`)
 *  - `import data from "./file.json"` works without an import attribute
 *  - app .ts files that call Metro-style `require()` (e.g. the generated
 *    hymn loaders) get a CommonJS `require` bound to their own location
 *  - React Native-only modules used by pure logic are swapped for small
 *    in-memory test doubles (see MOCKS below)
 *
 * TypeScript itself is handled by Node's built-in type stripping (Node >= 22.18).
 * Registered by tests/support/register.mjs (see the "test" script in package.json).
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const MOCKS = {
  "@react-native-async-storage/async-storage": new URL("./async-storage-mock.mjs", import.meta.url).href,
};

const RELATIVE = /^\.{1,2}\//;

export async function resolve(specifier, context, nextResolve) {
  if (Object.prototype.hasOwnProperty.call(MOCKS, specifier)) {
    return { url: MOCKS[specifier], shortCircuit: true };
  }
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    if (!RELATIVE.test(specifier) || !context.parentURL) throw error;
    for (const suffix of [".ts", ".tsx", "/index.ts"]) {
      try {
        return await nextResolve(specifier + suffix, context);
      } catch {
        // try the next candidate
      }
    }
    throw error;
  }
}

export async function load(url, context, nextLoad) {
  if (url.startsWith("file:") && url.endsWith(".json") && context.importAttributes?.type !== "json") {
    const source = await readFile(fileURLToPath(url), "utf8");
    return { format: "module", source: `export default ${source};`, shortCircuit: true };
  }
  if (url.startsWith("file:") && url.endsWith(".ts") && !url.includes("/node_modules/")) {
    const source = await readFile(fileURLToPath(url), "utf8");
    const usesRequire = /\brequire\(/.test(source);
    const prelude = usesRequire ? 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);\n' : "";
    // App sources are ES modules; say so explicitly to skip Node's CommonJS-then-ESM re-parse.
    return { format: "module-typescript", source: prelude + source, shortCircuit: true };
  }
  return nextLoad(url, context);
}
