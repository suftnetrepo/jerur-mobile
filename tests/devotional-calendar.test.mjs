/** The week strip's month heading, paging and date selection. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, getDevotionalForSelectedDate, getWeekDates, getWeekStart, toLocalDateKey, weekHeadingDate } from "../src/devotional/logic";

const day = (y, m, d) => new Date(y, m - 1, d);
const month = (date) => `${date.getFullYear()}-${date.getMonth() + 1}`;
const week = (date) => getWeekDates(getWeekStart(date));
/** The heading after selecting `date`, which also moves the strip to its week. */
const selected = (date) => month(weekHeadingDate(week(date), date));

test("a week spanning two months is headed by the selected date's month", () => {
  // Mon 29 June – Sun 5 July 2026
  assert.equal(selected(day(2026, 6, 29)), "2026-6");
  assert.equal(selected(day(2026, 6, 30)), "2026-6");
  assert.equal(selected(day(2026, 7, 1)), "2026-7");
  assert.equal(selected(day(2026, 7, 5)), "2026-7");
});

test("every selectable date heads its own month and year", () => {
  for (let date = day(2026, 1, 1); date < day(2029, 1, 1); date = addDays(date, 1)) {
    assert.equal(selected(date), month(date), toLocalDateKey(date));
    assert.ok(getDevotionalForSelectedDate(date), toLocalDateKey(date));
  }
});

test("December into January changes the year", () => {
  // Mon 28 December 2026 – Sun 3 January 2027
  assert.equal(selected(day(2026, 12, 31)), "2026-12");
  assert.equal(selected(day(2027, 1, 1)), "2027-1");
});

test("leap years", () => {
  assert.deepEqual(week(day(2028, 2, 29)).map(toLocalDateKey).slice(0, 3), ["2028-02-28", "2028-02-29", "2028-03-01"]);
  assert.equal(selected(day(2028, 2, 29)), "2028-2");
  assert.equal(selected(day(2028, 3, 1)), "2028-3");
  // 29 February reads the 28th's devotional.
  assert.equal(getDevotionalForSelectedDate(day(2028, 2, 29)).id, getDevotionalForSelectedDate(day(2028, 2, 28)).id);
});

test("paging forwards and back follows the week, then returns to the selection", () => {
  const picked = day(2026, 12, 9);
  const start = getWeekStart(picked);
  const headingAt = (weeks) => month(weekHeadingDate(getWeekDates(addDays(start, weeks * 7)), picked));
  assert.equal(headingAt(0), "2026-12");
  assert.equal(headingAt(3), "2026-12"); // 28 Dec – 3 Jan: mostly December
  assert.equal(headingAt(4), "2027-1");
  assert.equal(headingAt(-2), "2026-11");
  assert.equal(headingAt(0), "2026-12");
  // Paging never drifts off Mondays, including over the clock changes.
  for (let weeks = -60; weeks <= 60; weeks++) assert.equal(addDays(start, weeks * 7).getDay(), 1);
});
