import test from "node:test";
import assert from "node:assert/strict";
import { withSavedSettings } from "../src/church/settings-cache";

const settings = { features: ["bible", "hymns"] };
const offline = () => Promise.reject(new Error("Network Error"));
const answered = (status) => () => Promise.reject(Object.assign(new Error("HTTP"), { response: { status } }));

test("the last settings are used when the server cannot be reached", async () => {
  await assert.rejects(withSavedSettings("a", offline), /Network Error/);
  assert.deepEqual(await withSavedSettings("a", async () => settings), settings);
  assert.deepEqual(await withSavedSettings("a", offline), settings);
  assert.deepEqual(await withSavedSettings("a", answered(503)), settings);
});

test("a refusal and another church's copy are not papered over", async () => {
  await withSavedSettings("a", async () => settings);
  await assert.rejects(withSavedSettings("a", answered(404)), /HTTP/);
  await assert.rejects(withSavedSettings("b", offline), /Network Error/);
});
