import test from "node:test";
import assert from "node:assert/strict";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { awaitingChurchTheme } from "../src/theme/themes";

const state = { preference: null, settingsFetched: false, timedOut: false };

test("startup waits for the church theme only until the first answer", () => {
  assert.equal(awaitingChurchTheme(state), true);
  assert.equal(awaitingChurchTheme({ ...state, settingsFetched: true }), false);
  assert.equal(awaitingChurchTheme({ ...state, preference: "dark" }), false);
  assert.equal(awaitingChurchTheme({ ...state, timedOut: true }), false);
});

test("a retry after a failed settings fetch does not bring the splash back", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const observer = new QueryObserver(client, { queryKey: ["settings"], queryFn: () => Promise.reject(new Error("offline")) });
  const unsubscribe = observer.subscribe(() => {});
  await observer.refetch();
  const retry = observer.refetch();
  const during = observer.getCurrentResult();
  assert.equal(during.isLoading, true, "react-query reports the retry as loading");
  assert.equal(awaitingChurchTheme({ ...state, settingsFetched: during.isFetched }), false);
  await retry;
  unsubscribe();
  client.clear();
});
