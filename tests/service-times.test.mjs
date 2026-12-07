import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { serviceTimesAnswer } from "../src/lib/service-days";

test("service times come from the church's schedule", () => {
  assert.equal(
    serviceTimesAnswer([
      { title: "Sunday Service ", start_time: "10:00", end_time: "12:00", days: [0] },
      { title: "Midweek", start_time: "18:30", end_time: "20:00", days: [3] },
    ]),
    "Sunday Service: Sunday, 10:00 – 12:00\nMidweek: Wednesday, 18:30 – 20:00",
  );
  assert.match(serviceTimesAnswer([]), /check Service Times/);
});

test("the New Here screen states no times of its own", () => {
  const screen = fs.readFileSync(new URL("../app/(app)/new-here.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(screen, /\d{1,2}:\d{2}\s*(AM|PM)|90 minutes/i);
});
