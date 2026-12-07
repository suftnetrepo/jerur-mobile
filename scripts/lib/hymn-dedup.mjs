/**
 * Build-time hymn deduplication. Pure functions over the parsed hymns
 * (scripts/lib/hymn-markdown.mjs); the Markdown source is never changed.
 *
 * Two records are the same hymn when:
 *  1. identical lyrics — the same words, or the same set of stanzas. Case,
 *     punctuation, accents, stanza order and labels, repeated choruses and a
 *     closing "Amen" are ignored. Number and title don't matter.
 *  2. extended version — same base number ("039" / "039.15") and same title,
 *     and one contains every stanza of the other.
 * Anything else stays listed, including different lyrics under one title and
 * near-matches that differ in wording.
 *
 * Each group becomes one visible hymn:
 *  - number: the plain base number if the group has one, else the first in
 *    natural order;
 *  - lyrics, notation and attribution: the record with the most stanzas, so
 *    no verse is lost (the visible number's own record on a tie);
 *  - `aliases`: the other numbers, which still resolve to it;
 *  - `altTitles`: other titles, which search still matches;
 *  - `versions`: arrangement and attribution metadata of the other records.
 */
import { compareHymnIds, parseHymnId } from "../../src/hymns/hymn-id.ts";

/** Words only: case, accents, apostrophes, punctuation and spacing removed. */
export function foldLyric(text) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’‘`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function lyricFingerprint(hymn) {
  const all = hymn.blocks.filter((b) => b.type === "stanza").map((b) => foldLyric(b.text));
  const sung = all.filter((text) => !/^(amen ?)+$/.test(text));
  // A hymn that is nothing but "Amen" keeps it, or all such hymns would match each other.
  const stanzas = sung.length ? sung : all;
  return { words: stanzas.join(" "), stanzas: new Set(stanzas) };
}

const containsAll = (larger, smaller) => [...smaller].every((stanza) => larger.has(stanza));

function isPlainNumber(id) {
  const parts = parseHymnId(id);
  return parts !== null && parts.decimal === null && parts.suffix === "";
}

const preferredId = (a, b) => Number(isPlainNumber(b)) - Number(isPlainNumber(a)) || compareHymnIds(a, b);

/** Groups of records that are the same hymn (singletons included). */
export function groupDuplicates(hymns) {
  const parent = hymns.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const join = (a, b) => { parent[find(b)] = find(a); };
  const prints = hymns.map(lyricFingerprint);

  // 1. Identical lyrics.
  const seen = new Map();
  prints.forEach((print, i) => {
    for (const key of [`w:${print.words}`, `s:${[...print.stanzas].sort().join("|")}`]) {
      if (seen.has(key)) join(seen.get(key), i);
      else seen.set(key, i);
    }
  });

  // 2. Extended versions of the same numbered, same-titled hymn.
  const families = new Map();
  hymns.forEach((hymn, i) => {
    const key = `${parseHymnId(hymn.id).base}|${foldLyric(hymn.title)}`;
    if (!families.has(key)) families.set(key, []);
    families.get(key).push(i);
  });
  for (const members of families.values()) {
    for (const a of members) {
      for (const b of members) if (a !== b && containsAll(prints[a].stanzas, prints[b].stanzas)) join(a, b);
    }
  }

  const groups = new Map();
  hymns.forEach((hymn, i) => {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(hymn);
  });
  return [...groups.values()];
}

const versionOf = (hymn) => ({
  id: hymn.id,
  title: hymn.title,
  notation: hymn.notation,
  notes: hymn.blocks.filter((b) => b.type === "note").map((b) => b.label),
  credits: hymn.credits,
  copyright: hymn.copyright.statement,
  disclaimers: hymn.disclaimers,
});

function mergeGroup(group) {
  if (group.length === 1) return group[0];
  const members = [...group].sort((a, b) => preferredId(a.id, b.id));
  const [primary] = members;
  const size = (hymn) => lyricFingerprint(hymn).stanzas.size;
  const content = members.reduce((best, hymn) => (size(hymn) > size(best) ? hymn : best), primary);
  const others = members.filter((h) => h !== primary).sort((a, b) => compareHymnIds(a.id, b.id));
  const altTitles = [...new Set(others.map((h) => h.title))].filter((title) => foldLyric(title) !== foldLyric(primary.title));
  return {
    ...content,
    id: primary.id,
    title: primary.title,
    sourceTitle: primary.sourceTitle,
    aliases: others.map((h) => h.id),
    ...(altTitles.length ? { altTitles } : {}),
    versions: members.filter((h) => h !== content).sort((a, b) => compareHymnIds(a.id, b.id)).map(versionOf),
  };
}

/**
 * @param {object[]} hymns  every valid hymn
 * @returns {{ visible: object[], groups: Array<{id: string, hidden: string[], contentFrom: string}>, report: object }}
 */
export function deduplicateHymns(hymns) {
  const grouped = groupDuplicates(hymns);
  const visible = grouped.map(mergeGroup).sort((a, b) => compareHymnIds(a.id, b.id));

  const groups = visible
    .filter((h) => h.aliases)
    .map((h) => {
      const members = grouped.find((group) => group.some((m) => m.id === h.id));
      const contentFrom = members.find((m) => m.blocks === h.blocks).id;
      return { id: h.id, hidden: h.aliases, contentFrom };
    });

  const titles = new Map();
  for (const h of visible) titles.set(foldLyric(h.title), (titles.get(foldLyric(h.title)) ?? 0) + 1);

  return {
    visible,
    groups,
    report: {
      originalHymns: hymns.length,
      duplicatesHidden: hymns.length - visible.length,
      duplicateGroups: groups.length,
      visibleHymns: visible.length,
      /** Visible hymns that share a title with another visible hymn. */
      distinctSharedTitleHymns: visible.filter((h) => titles.get(foldLyric(h.title)) > 1).length,
      sharedTitles: [...titles.values()].filter((n) => n > 1).length,
      /** Visible decimal/letter-suffixed numbers ("20014A"). */
      distinctNumberedVariants: visible.filter((h) => !isPlainNumber(h.id)).length,
    },
  };
}
