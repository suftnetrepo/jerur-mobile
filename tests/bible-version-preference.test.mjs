/** The reader's translation preference: storage key, KJV fallback, persistence, immediate updates. */
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  BIBLE_VERSION_STORAGE_KEY,
  __resetBibleVersionStoreForTests,
  ensureBibleVersionLoaded,
  getBibleVersionSnapshot,
  loadStoredBibleVersion,
  setBibleVersion,
  subscribeToBibleVersion,
} from "../src/bible/version-preference";

beforeEach(async () => {
  __resetBibleVersionStoreForTests();
  await AsyncStorage.clear();
});

test("uses the bible-reader-version key", () => {
  assert.equal(BIBLE_VERSION_STORAGE_KEY, "bible-reader-version");
});

test("falls back to KJV when nothing, something invalid or BBE is stored", async () => {
  assert.equal(await loadStoredBibleVersion(), "kjv");
  for (const bad of ["bbe", "KJV ", "niv", "{}"]) {
    await AsyncStorage.setItem(BIBLE_VERSION_STORAGE_KEY, bad);
    assert.equal(await loadStoredBibleVersion(), "kjv", bad);
  }
  AsyncStorage.__failNext();
  assert.equal(await loadStoredBibleVersion(), "kjv");
});

test("is null until loaded, then the stored translation", async () => {
  await AsyncStorage.setItem(BIBLE_VERSION_STORAGE_KEY, "ylt");
  assert.equal(getBibleVersionSnapshot(), null);
  let notified = 0;
  subscribeToBibleVersion(() => notified++);
  assert.equal(await ensureBibleVersionLoaded(), "ylt");
  assert.equal(getBibleVersionSnapshot(), "ylt");
  assert.equal(notified, 1);
});

test("a selection applies immediately, persists, and survives a new session", async () => {
  let notified = 0;
  subscribeToBibleVersion(() => notified++);
  const pending = setBibleVersion("web");
  assert.equal(getBibleVersionSnapshot(), "web");
  assert.equal(notified, 1);
  await pending;
  assert.equal(AsyncStorage.__dump()[BIBLE_VERSION_STORAGE_KEY], "web");

  __resetBibleVersionStoreForTests();
  assert.equal(await ensureBibleVersionLoaded(), "web");
});

test("a choice made while the stored value is loading wins", async () => {
  await AsyncStorage.setItem(BIBLE_VERSION_STORAGE_KEY, "asv");
  const loading = ensureBibleVersionLoaded();
  await setBibleVersion("ylt");
  assert.equal(await loading, "ylt");
  assert.equal(getBibleVersionSnapshot(), "ylt");
});

test("invalid ids are ignored; a failed write still applies for the session", async () => {
  await setBibleVersion("asv");
  await setBibleVersion("bbe");
  assert.equal(getBibleVersionSnapshot(), "asv");
  AsyncStorage.__failNext();
  await setBibleVersion("web");
  assert.equal(getBibleVersionSnapshot(), "web");
});
