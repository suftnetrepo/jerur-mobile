import assert from "node:assert/strict";
import { test } from "node:test";
import { hasCheckInCard, homeHero } from "../src/home/hero";

const hero = (isLoading, hasNotification, hasServiceCard) =>
  homeHero({ isLoading, hasNotification, hasServiceCard });

test("the welcome banner shows only when there is nothing else to show", () => {
  assert.equal(hero(false, false, false).banner, true);
  assert.equal(hero(false, true, false).banner, false);
  assert.equal(hero(false, false, true).banner, false);
  assert.equal(hero(false, true, true).banner, false);
});

test("nothing but the placeholder shows while loading", () => {
  assert.deepEqual(hero(true, false, false), {
    skeleton: true, serviceCard: false, notification: false, banner: false,
  });
});

test("a reminder the card would not draw does not hide the banner", () => {
  assert.equal(hasCheckInCard(undefined), false);
  assert.equal(hasCheckInCard({ showReminder: false, serviceId: "s", title: "Sunday" }), false);
  assert.equal(hasCheckInCard({ showReminder: true, title: "Sunday" }), false);
  assert.equal(hasCheckInCard({ showReminder: true, serviceId: "s", title: "Sunday" }), true);
});
