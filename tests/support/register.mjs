// Loaded with `node --import ./tests/support/register.mjs` — see ts-hooks.mjs.
import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);
