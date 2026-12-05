import { test } from "node:test";
import assert from "node:assert/strict";
import { compareHymnIds, isHymnNumberQuery, normaliseHymnNumber, parseHymnId } from "../src/hymns/hymn-id";

test("parseHymnId splits base, decimal and suffix", () => {
  assert.deepEqual(parseHymnId("008"), { base: 8, decimal: null, suffix: "" });
  assert.deepEqual(parseHymnId("008.15"), { base: 8, decimal: 15, suffix: "" });
  assert.deepEqual(parseHymnId("20014A"), { base: 20014, decimal: null, suffix: "A" });
  assert.deepEqual(parseHymnId("20014b"), { base: 20014, decimal: null, suffix: "B" });
  assert.deepEqual(parseHymnId(" 670.7 "), { base: 670, decimal: 7, suffix: "" });
  for (const bad of ["", "abc", "8.", ".15", "A20014", "8-1", "008.15.2", "1 2"]) {
    assert.equal(parseHymnId(bad), null, `"${bad}" should not parse`);
  }
});

test("normaliseHymnNumber applies leading-zero normalisation", () => {
  assert.equal(normaliseHymnNumber("8"), "008");
  assert.equal(normaliseHymnNumber("08"), "008");
  assert.equal(normaliseHymnNumber("0008"), "008");
  assert.equal(normaliseHymnNumber("0"), "000");
  assert.equal(normaliseHymnNumber("8.15"), "008.15");
  assert.equal(normaliseHymnNumber("008.15"), "008.15");
  assert.equal(normaliseHymnNumber("20014a"), "20014A");
  assert.equal(normaliseHymnNumber("1002"), "1002");
  assert.equal(normaliseHymnNumber("21268"), "21268");
  assert.equal(normaliseHymnNumber("amazing"), null);
  assert.equal(isHymnNumberQuery("20014A"), true);
  assert.equal(isHymnNumberQuery("Amazing Grace"), false);
});

test("compareHymnIds sorts numeric, decimal and alphabetical segments naturally", () => {
  const shuffled = ["20015", "009", "1002", "008.16", "20014B", "008", "999", "000", "20014A", "008.15", "670.12", "670.7", "670", "531A", "531"];
  const expected = ["000", "008", "008.15", "008.16", "009", "531", "531A", "670", "670.7", "670.12", "999", "1002", "20014A", "20014B", "20015"];
  assert.deepEqual([...shuffled].sort(compareHymnIds), expected);
  // Number(id) sorting would put "20014A" (NaN) somewhere arbitrary; string sorting would put "1002" before "999".
  assert.ok(compareHymnIds("999", "1002") < 0);
  assert.ok(compareHymnIds("008.16", "009") < 0);
  assert.ok(compareHymnIds("20014B", "20015") < 0);
});

test("compareHymnIds is total and antisymmetric, including non-id strings", () => {
  const values = ["001", "x", "008.15", "", "20014A", "abc", "8"];
  for (const a of values) {
    assert.equal(compareHymnIds(a, a), 0);
    for (const b of values) {
      assert.equal(Math.sign(compareHymnIds(a, b)) + Math.sign(compareHymnIds(b, a)), 0, `${a} vs ${b}`);
    }
  }
  assert.ok(compareHymnIds("001", "abc") < 0, "valid ids sort before non-ids");
});
