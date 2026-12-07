import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import AsyncStorage from "@react-native-async-storage/async-storage"; // in-memory mock, see tests/support/ts-hooks.mjs
import { DEFAULT_READER_FONT_SIZE, READER_FONT_SIZES, isReaderFontSize, stepReaderFontSize } from "../src/hymns/reader-font-sizes";
import { loadReaderFontSize, saveReaderFontSize } from "../src/hymns/reader-preferences-storage";
import { loadLibraryNoticeDismissed, saveLibraryNoticeDismissed } from "../src/hymns/library-notice-storage";

const mock = AsyncStorage;

beforeEach(async () => {
  await AsyncStorage.clear();
});

test("font size steps along the shared scale and clamps at both ends", () => {
  assert.equal(DEFAULT_READER_FONT_SIZE, 19);
  assert.deepEqual([...READER_FONT_SIZES], [15, 17, 19, 21, 23, 25]);
  assert.equal(stepReaderFontSize(19, "increase"), 21);
  assert.equal(stepReaderFontSize(19, "decrease"), 17);
  assert.equal(stepReaderFontSize(25, "increase"), 25);
  assert.equal(stepReaderFontSize(15, "decrease"), 15);
  assert.equal(stepReaderFontSize(18, "increase"), 19, "off-scale values snap to the next step");
});

test("only on-scale sizes are accepted from storage", () => {
  for (const size of READER_FONT_SIZES) assert.equal(isReaderFontSize(size), true);
  for (const bad of [null, undefined, NaN, 0, 18, 100, "19"]) assert.equal(isReaderFontSize(bad), false, String(bad));
});

test("reader font size persists under the existing hymn key", async () => {
  assert.equal(await loadReaderFontSize(), null);
  await saveReaderFontSize(23);
  assert.equal(await loadReaderFontSize(), 23);
  assert.equal(await AsyncStorage.getItem("hymns-reader-font-size"), "23", "existing users keep their saved size");
});

test("a storage failure falls back to the default instead of throwing", async () => {
  mock.__failNext();
  assert.equal(await loadReaderFontSize(), null);
});

test("library-updated notice dismissal persists", async () => {
  assert.equal(await loadLibraryNoticeDismissed(), false);
  await saveLibraryNoticeDismissed();
  assert.equal(await loadLibraryNoticeDismissed(), true);
  mock.__failNext();
  await saveLibraryNoticeDismissed(); // must not throw
  mock.__failNext();
  assert.equal(await loadLibraryNoticeDismissed(), false, "unreadable state shows the notice rather than crashing");
});
