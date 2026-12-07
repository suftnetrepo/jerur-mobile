/**
 * Lookup, search and navigation against the generated hymn library — the
 * same modules the app uses (index.json + lazy loaders). Skipped when the
 * library hasn't been generated from the hymn source on this checkout.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  foldSearchText,
  getHymnById,
  getHymnCount,
  getHymnPosition,
  getHymnSummary,
  getHymns,
  getNextHymn,
  getPreviousHymn,
  resolveHymnId,
  searchHymns,
} from "../src/hymns/hymns-lookup";
import { compareHymnIds } from "../src/hymns/hymn-id";
import { formatVersionLines } from "../src/hymns/attribution";

const skip = getHymnCount() === 0 ? "hymn library not generated on this checkout (run npm run hymns:generate)" : false;
const ids = (list) => list.map((h) => h.id);

test("exposes the 2,640 unique hymns in natural order", { skip }, () => {
  const hymns = getHymns();
  assert.equal(getHymnCount(), 2640);
  assert.deepEqual(ids([...hymns].sort((a, b) => compareHymnIds(a.id, b.id))), ids([...hymns]));
  assert.equal(hymns[0].id, "000");
  assert.equal(hymns[1].id, "001");
});

test("exact and normalised id lookup", { skip }, () => {
  assert.equal(resolveHymnId("8"), "008");
  assert.equal(resolveHymnId("08"), "008");
  assert.equal(resolveHymnId(" 008 "), "008");
  assert.equal(resolveHymnId("531"), "531");
  assert.equal(resolveHymnId("20014A"), "20014A");
  assert.equal(resolveHymnId("20014a"), "20014A");
  assert.equal(resolveHymnId("21268"), "21268");
  assert.equal(getHymnSummary("1")?.title, "Holy, Holy, Holy");
});

test("invalid hymn ids resolve to nothing and never throw", { skip }, () => {
  for (const bad of [undefined, null, "", "   ", "abc", "20014", "99998", "20228", "008.99", "../../etc/passwd", "1e3", "-1", "999999"]) {
    assert.equal(resolveHymnId(bad), undefined, String(bad));
    assert.equal(getHymnById(bad), undefined, String(bad));
    assert.equal(getHymnSummary(bad), undefined, String(bad));
    assert.equal(getPreviousHymn(bad), undefined, String(bad));
    assert.equal(getNextHymn(bad), undefined, String(bad));
    assert.equal(getHymnPosition(bad), -1, String(bad));
  }
});

test("getHymnById loads the full hymn on demand", { skip }, () => {
  const hymn = getHymnById("008");
  assert.ok(hymn);
  assert.equal(hymn.id, "008");
  assert.equal(hymn.title, "Glory to His Name");
  assert.equal(hymn.sourceTitle, "Glory To His Name");
  assert.ok(hymn.blocks.some((b) => b.type === "stanza" && b.kind === "chorus"));
  assert.equal(getHymnById("8")?.id, "008", "normalised ids load too");
  assert.equal(getHymnById("531A")?.id, "531", "merged numbers load the kept hymn");
  const withNote = getHymnById("20211");
  assert.ok(withNote?.blocks.some((b) => b.type === "note" && b.label === "Round"));
});

test("number search: 8 -> 008 first and once, then prefix matches", { skip }, () => {
  const results = ids(searchHymns("8"));
  assert.equal(results[0], "008");
  assert.ok(!results.includes("008.15") && !results.includes("008.16"), "merged numbers are not listed");
  assert.ok(results.includes("080"), "prefix matches follow");
});

test("number search resolves exact variants and suffixes", { skip }, () => {
  assert.equal(searchHymns("20159B")[0].id, "20159B", "a variant with different lyrics stays listed");
  assert.equal(searchHymns("20014A")[0].id, "20014A");
  assert.equal(searchHymns("20014a")[0].id, "20014A");
});

test("searching a base number exposes variants even when the base hymn does not exist", { skip }, () => {
  assert.equal(resolveHymnId("20014"), undefined);
  const results = ids(searchHymns("20014"));
  assert.equal(results[0], "20014A");
  const twoVariants = ids(searchHymns("20159"));
  assert.deepEqual(twoVariants.slice(0, 2), ["20159A", "20159B"]);
});

test("five-digit numbers resolve directly", { skip }, () => {
  assert.equal(searchHymns("21268")[0].id, "21268");
  assert.equal(searchHymns("40011")[0].id, "40011");
});

test("title search is case-insensitive and ranks exact before partial matches", { skip }, () => {
  const exact = searchHymns("glory to his name");
  assert.equal(exact[0].id, "008", "listed once, under the base number");
  assert.ok(exact.slice(1).every((h) => foldSearchText(h.title) !== "glory to his name"));
  assert.deepEqual(ids(searchHymns("GLORY TO HIS NAME").slice(0, 3)), ids(exact.slice(0, 3)));

  const results = searchHymns("holy");
  const tierOf = (title) => {
    const t = foldSearchText(title);
    if (t === "holy") return 0;
    if (t.startsWith("holy")) return 1;
    if (` ${t}`.includes(" holy")) return 2;
    return 3;
  };
  const tiers = results.map((h) => tierOf(h.title));
  assert.deepEqual([...tiers].sort((a, b) => a - b), tiers, "match strength never increases down the list");
  assert.ok(results.length > 5);
});

test("title search folds punctuation and apostrophes", { skip }, () => {
  assert.equal(foldSearchText("Savior’s Birth!"), "saviors birth");
  assert.ok(ids(searchHymns("saviors birth")).includes("000"));
  assert.ok(ids(searchHymns("Savior's Birth")).includes("000"));
  assert.ok(ids(searchHymns("rejoice birth")).includes("000"), "all query words, any order");
});

test("empty and non-matching searches", { skip }, () => {
  assert.deepEqual(searchHymns(""), []);
  assert.deepEqual(searchHymns("   "), []);
  assert.deepEqual(searchHymns("zzqqxx"), []);
});

test("search operates on the index alone and stays fast", { skip }, () => {
  const queries = ["a", "holy", "glory to his name", "8", "20014", "jesus", "the lord is my shepherd"];
  const start = performance.now();
  for (let i = 0; i < 20; i++) for (const q of queries) searchHymns(q);
  const perQuery = (performance.now() - start) / (20 * queries.length);
  assert.ok(perQuery < 25, `average ${perQuery.toFixed(2)}ms per search`);
});

test("previous/next navigation follows natural order and stops at the boundaries", { skip }, () => {
  const hymns = getHymns();
  const first = hymns[0];
  const last = hymns[hymns.length - 1];
  assert.equal(getPreviousHymn(first.id), undefined);
  assert.equal(getNextHymn(last.id), undefined);
  assert.equal(getNextHymn(first.id)?.id, hymns[1].id);
  assert.equal(getPreviousHymn(last.id)?.id, hymns[hymns.length - 2].id);
  assert.equal(getNextHymn("008")?.id, "009", "merged duplicates are skipped");
  assert.equal(getPreviousHymn("009")?.id, "008");
  assert.equal(getNextHymn("008.16")?.id, "009", "a merged number navigates from the hymn that replaced it");
  assert.equal(getPreviousHymn("20014A")?.id, hymns[getHymnPosition("20014A") - 1].id);
  assert.equal(getNextHymn("8")?.id, "009", "navigation accepts normalised ids");
});

test("every merged number resolves, searches and loads as the hymn that replaced it", { skip }, () => {
  const merged = getHymns().filter((h) => h.aliases);
  assert.equal(merged.flatMap((h) => h.aliases).length, 92);
  for (const hymn of merged) {
    for (const alias of hymn.aliases) {
      assert.equal(resolveHymnId(alias), hymn.id, alias);
      assert.equal(resolveHymnId(alias.toLowerCase()), hymn.id, alias);
      assert.equal(searchHymns(alias)[0].id, hymn.id, `search ${alias}`);
      assert.equal(getHymnById(alias)?.id, hymn.id, `load ${alias}`);
    }
  }
});

test("the reported duplicates appear once, with the extra verse kept", { skip }, () => {
  for (const [base, alias] of [["039", "039.15"], ["041", "041.15"]]) {
    assert.equal(resolveHymnId(alias), base);
    assert.equal(resolveHymnId(alias.replace(/^0/, "")), base, "without the leading zero");
    assert.ok(!ids(getHymns()).includes(alias));
    const hymn = getHymnById(base);
    assert.equal(hymn.blocks.filter((b) => b.type === "stanza" && b.kind === "verse").length, 4);
  }
  assert.deepEqual(ids(searchHymns("god of our fathers")).filter((id) => id.startsWith("039")), ["039"]);
  assert.ok(formatVersionLines(getHymnById("039")).some((line) => line.startsWith("039: Key of F")), "the other arrangement is kept");
});

test("an alternative title still finds the merged hymn", { skip }, () => {
  assert.equal(searchHymns("Psalm 103").filter((h) => h.id === "20346").length, 1);
});
