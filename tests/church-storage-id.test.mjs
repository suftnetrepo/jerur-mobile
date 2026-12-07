import test from "node:test";
import assert from "node:assert/strict";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { churchStorageId } from "../src/church/church-storage-id";
import { loadThemePreference, saveThemePreference } from "../src/theme/theme-storage";

// The server returns a different externalId for the same church every search.
test("a theme choice survives choosing the same church again", async () => {
  const first = { _id: "church-1", externalId: "key-a" };
  const again = { _id: "church-1", externalId: "key-b" };
  await saveThemePreference(churchStorageId(first), "dark");
  assert.equal(await loadThemePreference(churchStorageId(again), again.externalId), "dark");
});

test("a choice saved under the earlier key is carried over", async () => {
  await AsyncStorage.setItem("member-theme-override:old-key", "light");
  assert.equal(await loadThemePreference("church-2", "old-key"), "light");
  assert.equal(await loadThemePreference("church-2", "a-newer-key"), "light");
});

test("without a church id the key is the externalId", () => {
  assert.equal(churchStorageId({ externalId: "k" }), "k");
  assert.equal(churchStorageId(null), "");
});
